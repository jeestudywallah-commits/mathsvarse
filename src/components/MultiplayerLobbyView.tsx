import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Flag, LogOut, Play, Plus, Send, Users, Wifi, WifiOff } from 'lucide-react';
import { LobbySnapshot, MultiplayerClient } from '../lib/multiplayerClient';
import { CarDesign, TRACK_MAPS, TrackId } from '../math/carPhysics';

interface MultiplayerLobbyViewProps {
  driverName: string;
  design: CarDesign;
  onLaunchMultiplayerRace: (trackId: TrackId) => void;
}

export const MultiplayerLobbyView: React.FC<MultiplayerLobbyViewProps> = ({
  driverName,
  design,
  onLaunchMultiplayerRace,
}) => {
  const clientRef = useRef<MultiplayerClient | null>(null);
  const [lobby, setLobby] = useState<LobbySnapshot>({
    connected: false,
    clientId: null,
    rooms: [],
    error: null,
  });
  const [newRoomName, setNewRoomName] = useState('Alpine GT3 Engineering');
  const [newRoomTrack, setNewRoomTrack] = useState<TrackId>('gp');
  const [chatText, setChatText] = useState('');

  useEffect(() => {
    const client = new MultiplayerClient((snap) => setLobby(snap));
    clientRef.current = client;
    client.connect();
    return () => {
      client.disconnect();
      clientRef.current = null;
    };
  }, []);

  const currentRoom = useMemo(() => {
    if (!lobby.clientId) return null;
    return lobby.rooms.find((r) => r.players.some((p) => p.id === lobby.clientId)) ?? null;
  }, [lobby]);

  const me = useMemo(() => {
    if (!currentRoom || !lobby.clientId) return null;
    return currentRoom.players.find((p) => p.id === lobby.clientId) ?? null;
  }, [currentRoom, lobby.clientId]);

  const createRoom = (e: React.FormEvent) => {
    e.preventDefault();
    clientRef.current?.send({
      type: 'room:create',
      roomName: newRoomName,
      trackId: newRoomTrack,
      playerName: driverName,
      carName: design.name,
      paintHex: design.paintHex,
    });
  };

  const joinRoom = (roomId: string) => {
    clientRef.current?.send({
      type: 'room:join',
      roomId,
      playerName: driverName,
      carName: design.name,
      paintHex: design.paintHex,
    });
  };

  const sendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    clientRef.current?.send({ type: 'room:chat', text: chatText });
    setChatText('');
  };

  return (
    <div className="space-y-5">
      <div className="mv-glass rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 border border-[#38bdf8]/30">
        <div>
          <div className="text-[10px] font-extrabold tracking-[1.6px] uppercase text-[#38bdf8]">
            Live WebSocket Multiplayer Grid
          </div>
          <h2 className="font-display text-2xl font-bold text-white mt-0.5">
            Online Racing Lobby & Telemetry Rooms
          </h2>
          <p className="text-xs text-slate-300 mt-1">
            Real-time WebSocket rooms shared across browser clients on this server.
          </p>
        </div>

        <div
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold font-mono-num ${
            lobby.connected
              ? 'bg-emerald-950/50 border-emerald-400/50 text-emerald-300'
              : 'bg-rose-950/50 border-rose-400/50 text-rose-300'
          }`}
        >
          {lobby.connected ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
          {lobby.connected ? `Connected · ID ${lobby.clientId ?? '—'}` : 'Connecting to /ws...'}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Create Room + Active Rooms */}
        <div className="lg:col-span-5 space-y-4">
          <form onSubmit={createRoom} className="mv-glass rounded-xl p-4 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-[#38bdf8] flex items-center gap-1.5">
              <Plus className="w-4 h-4" /> Create New Multiplayer Room
            </div>
            <input
              type="text"
              value={newRoomName}
              maxLength={32}
              onChange={(e) => setNewRoomName(e.target.value)}
              placeholder="Room name"
              className="w-full px-3 py-2 rounded-lg bg-[#050d1f] border border-[#1d3f6e] text-xs text-white focus:outline-none focus:border-[#38bdf8]"
            />
            <div className="flex items-center gap-2">
              <select
                value={newRoomTrack}
                onChange={(e) => setNewRoomTrack(e.target.value as TrackId)}
                className="flex-1 px-3 py-2 rounded-lg bg-[#050d1f] border border-[#1d3f6e] text-xs text-white focus:outline-none"
              >
                {(Object.keys(TRACK_MAPS) as TrackId[]).map((id) => (
                  <option key={id} value={id}>
                    {TRACK_MAPS[id].name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={!lobby.connected}
                className="px-4 py-2 rounded-lg bg-[#38bdf8] hover:bg-[#7dd3fc] disabled:opacity-50 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Create Grid
              </button>
            </div>
          </form>

          <div className="mv-glass rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-white">
              <span className="flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#a855f7]" />
                Open Server Rooms ({lobby.rooms.length})
              </span>
            </div>
            <div className="space-y-2 max-h-[340px] overflow-y-auto mv-scroll">
              {lobby.rooms.map((room) => {
                const inThisRoom = currentRoom?.id === room.id;
                return (
                  <div
                    key={room.id}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                      inThisRoom
                        ? 'bg-[#0e264a] border-[#38bdf8]'
                        : 'bg-[#061226] border-[#1a345a]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-display text-sm font-bold text-white truncate">{room.name}</div>
                      <div className="text-[11px] font-mono-num text-slate-400">
                        {TRACK_MAPS[room.trackId as TrackId]?.name ?? room.trackId} · {room.players.length}/12 drivers · {room.status}
                      </div>
                    </div>
                    {inThisRoom ? (
                      <button
                        onClick={() => clientRef.current?.send({ type: 'room:leave' })}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <LogOut className="w-3.5 h-3.5" /> Leave
                      </button>
                    ) : (
                      <button
                        onClick={() => joinRoom(room.id)}
                        disabled={!lobby.connected}
                        className="px-3 py-1.5 rounded-lg bg-[#a855f7] hover:bg-[#c084fc] text-white text-xs font-semibold cursor-pointer shrink-0"
                      >
                        Join
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Active Room Drivers & Real-Time Chat */}
        <div className="lg:col-span-7 mv-glass rounded-xl p-5 space-y-4">
          {currentRoom ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1d3f6e] pb-3">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#38bdf8] font-bold">
                    Active Room · {TRACK_MAPS[currentRoom.trackId as TrackId]?.name ?? currentRoom.trackId}
                  </div>
                  <h3 className="font-display text-xl font-bold text-white">{currentRoom.name}</h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      clientRef.current?.send({ type: 'player:ready', ready: !(me?.ready ?? false) })
                    }
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer border ${
                      me?.ready
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                        : 'bg-[#091a36] border-[#38bdf8]/40 text-slate-200'
                    }`}
                  >
                    {me?.ready ? 'Ready ✓' : 'Mark Ready'}
                  </button>
                  <button
                    onClick={() => {
                      clientRef.current?.send({ type: 'room:start' });
                      onLaunchMultiplayerRace((currentRoom.trackId as TrackId) || 'gp');
                    }}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-[#f97316] to-[#ea580c] text-white text-xs font-bold cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Start Race Session
                  </button>
                </div>
              </div>

              {/* Connected Drivers */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-300">Connected Drivers</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {currentRoom.players.map((p) => (
                    <div
                      key={p.id}
                      className="px-3 py-2.5 rounded-lg bg-[#061226] border border-[#1a345a] flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0 border border-white/40"
                          style={{ backgroundColor: p.paintHex }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {p.name} {p.id === lobby.clientId ? '(You)' : ''}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">{p.carName}</div>
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-mono-num font-bold ${
                          p.ready ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      >
                        {p.ready ? 'READY' : 'TUNING'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Live Room Chat */}
              <div className="space-y-2 pt-2 border-t border-[#1d3f6e]">
                <div className="text-xs font-semibold text-slate-300">Room Comms</div>
                <div className="h-44 overflow-y-auto mv-scroll bg-[#050d1f] border border-[#173056] rounded-xl p-3 space-y-1.5">
                  {currentRoom.chat.map((c) => (
                    <div key={c.id} className="text-xs">
                      <span className="font-bold text-[#38bdf8]">{c.sender}: </span>
                      <span className="text-slate-200">{c.text}</span>
                    </div>
                  ))}
                </div>
                <form onSubmit={sendChat} className="flex gap-2">
                  <input
                    type="text"
                    value={chatText}
                    maxLength={140}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder="Send message to grid drivers..."
                    className="flex-1 px-3 py-2 rounded-lg bg-[#050d1f] border border-[#1d3f6e] text-xs text-white focus:outline-none focus:border-[#38bdf8]"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-lg bg-[#38bdf8] hover:bg-[#7dd3fc] text-slate-950 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" /> Send
                  </button>
                </form>
              </div>
            </>
          ) : (
            <div className="py-16 text-center space-y-3">
              <Flag className="w-8 h-8 text-[#38bdf8] mx-auto" />
              <div className="font-display text-lg font-bold text-white">Join or Create a Grid</div>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                Select any open server room on the left to test live WebSocket room comms, driver readiness, and launch into multiplayer racing.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

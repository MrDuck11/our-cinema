const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: { origin: "*" },
    pingTimeout: 60000,
    pingInterval: 25000
});

app.use(express.static(__dirname));

// Храним состояние комнаты в памяти сервера
const roomState = {
    source: null,      // { type: 'yt', id: '...' }
    isPlaying: false,
    currentTime: 0,
    lastUpdate: Date.now()
};

io.on('connection', (socket) => {
    const roomId = "our-private-cinema";
    socket.join(roomId);

    // Сразу отправляем новому/переподключившемуся пользователю текущее видео и время
    if (roomState.source) {
        let estimatedTime = roomState.currentTime;
        if (roomState.isPlaying) {
            estimatedTime += (Date.now() - roomState.lastUpdate) / 1000;
        }
        socket.emit('sync-state', {
            source: roomState.source,
            isPlaying: roomState.isPlaying,
            time: estimatedTime
        });
    }

    socket.on('join-room', (rId) => {
        socket.join(rId || roomId);
    });

    socket.on('change-source', (source) => {
        roomState.source = source;
        roomState.isPlaying = true;
        roomState.currentTime = 0;
        roomState.lastUpdate = Date.now();
        io.to(roomId).emit('change-source', source);
    });

    socket.on('video-action', (data) => {
        roomState.isPlaying = (data.type === 'play');
        roomState.currentTime = data.time;
        roomState.lastUpdate = Date.now();
        socket.to(roomId).emit('video-action', data);
    });

    // Принудительный запрос синхронизации от пользователя
    socket.on('request-sync', () => {
        if (roomState.source) {
            let estimatedTime = roomState.currentTime;
            if (roomState.isPlaying) {
                estimatedTime += (Date.now() - roomState.lastUpdate) / 1000;
            }
            socket.emit('sync-state', {
                source: roomState.source,
                isPlaying: roomState.isPlaying,
                time: estimatedTime
            });
        }
    });

    socket.on('chat-message', (msg) => {
        io.to(roomId).emit('chat-message', msg);
    });

    socket.on('ping-keepalive', () => {});

    socket.on('voice-join', () => {
        socket.to(roomId).emit('voice-join');
    });

    socket.on('voice-offer', (data) => {
        socket.to(roomId).emit('voice-offer', data.offer);
    });

    socket.on('voice-answer', (data) => {
        socket.to(roomId).emit('voice-answer', data.answer);
    });

    socket.on('voice-candidate', (data) => {
        socket.to(roomId).emit('voice-candidate', data.candidate);
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Сервер запущен на порту ${PORT}`));

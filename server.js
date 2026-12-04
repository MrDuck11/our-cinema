const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: { origin: "*" },
    pingTimeout: 60000,   // Ждём до 60 сек перед разрывом при плохом интернете
    pingInterval: 25000   // Проверяем связь каждые 25 сек
});

// Раздаем статические файлы из корня папки
app.use(express.static(__dirname));

io.on('connection', (socket) => {
    let currentRoom = "our-private-cinema";

    socket.on('join-room', (roomId) => {
        currentRoom = roomId;
        socket.join(roomId);
    });

    socket.on('video-action', (data) => {
        socket.to(currentRoom).emit('video-action', data);
    });

    socket.on('change-source', (source) => {
        io.to(currentRoom).emit('change-source', source);
    });

    socket.on('chat-message', (msg) => {
        io.to(currentRoom).emit('chat-message', msg);
    });

    // Поддержание соединения активным
    socket.on('ping-keepalive', () => {});

    // Обработка голосового чата
    socket.on('voice-join', (roomId) => {
        socket.to(roomId || currentRoom).emit('voice-join');
    });

    socket.on('voice-offer', (data) => {
        socket.to(data.roomId || currentRoom).emit('voice-offer', data.offer);
    });

    socket.on('voice-answer', (data) => {
        socket.to(data.roomId || currentRoom).emit('voice-answer', data.answer);
    });

    socket.on('voice-candidate', (data) => {
        socket.to(data.roomId || currentRoom).emit('voice-candidate', data.candidate);
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Сервер запущен на порту ${PORT}`));

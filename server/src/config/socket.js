const jwt = require('jsonwebtoken');

const connectedUsers = new Map(); // userId -> Set of socketIds

const initializeSocket = (io) => {
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Authentication required'));
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = decoded.id;
      socket.organizationId = decoded.organizationId;
      socket.role = decoded.role;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const { userId, organizationId } = socket;

    // Track connected users
    if (!connectedUsers.has(userId)) connectedUsers.set(userId, new Set());
    connectedUsers.get(userId).add(socket.id);

    // Join organization room for org-wide broadcasts
    socket.join(`org:${organizationId}`);
    socket.join(`user:${userId}`);

    socket.on('join_task', (taskId) => socket.join(`task:${taskId}`));
    socket.on('leave_task', (taskId) => socket.leave(`task:${taskId}`));

    socket.on('disconnect', () => {
      const userSockets = connectedUsers.get(userId);
      if (userSockets) {
        userSockets.delete(socket.id);
        if (userSockets.size === 0) connectedUsers.delete(userId);
      }
    });
  });
};

const emitToUser = (io, userId, event, data) => {
  io.to(`user:${userId}`).emit(event, data);
};

const emitToOrg = (io, organizationId, event, data) => {
  io.to(`org:${organizationId}`).emit(event, data);
};

const emitToTask = (io, taskId, event, data) => {
  io.to(`task:${taskId}`).emit(event, data);
};

const isUserOnline = (userId) => connectedUsers.has(userId) && connectedUsers.get(userId).size > 0;

module.exports = { initializeSocket, emitToUser, emitToOrg, emitToTask, isUserOnline };

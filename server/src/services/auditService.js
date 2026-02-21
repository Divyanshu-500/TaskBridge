const AuditLog = require('../models/AuditLog');

const logAction = async (req, data) => {
  try {
    const { entityType, entityId, entityName, actorId, ...rest } = data;
    await AuditLog.create({
      organizationId: req.user.organizationId,
      actor: actorId || req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
      ipAddress: req.ip || req.connection?.remoteAddress,
      targetType: entityType || rest.targetType,
      targetId: entityId || rest.targetId,
      targetName: entityName || rest.targetName,
      details: rest.details || {},
      ...rest,
    });
  } catch (err) {
    console.error('Audit log failed:', err.message);
  }
};

module.exports = { logAction };

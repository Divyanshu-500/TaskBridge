const Organization = require('../models/Organization');
const { logAction } = require('../services/auditService');

exports.getOrganization = async (req, res, next) => {
  try {
    const org = await Organization.findById(req.user.organizationId);
    if (!org) return res.status(404).json({ error: 'Organization not found.' });
    res.json({ organization: org });
  } catch (err) {
    next(err);
  }
};

exports.updateOrganization = async (req, res, next) => {
  try {
    const { name, branding, settings } = req.body;
    const org = await Organization.findById(req.user.organizationId);
    if (!org) return res.status(404).json({ error: 'Organization not found.' });

    if (name) org.name = name;
    if (branding) org.branding = { ...org.branding.toObject(), ...branding };
    if (settings) org.settings = { ...org.settings.toObject(), ...settings };

    await org.save();

    await logAction(req, {
      action: 'organization_updated',
      targetType: 'organization',
      targetId: org._id,
      targetName: org.name,
    });

    // Broadcast branding change to all org members
    req.io.to(`org:${org._id}`).emit('organization:updated', { branding: org.branding });

    res.json({ organization: org });
  } catch (err) {
    next(err);
  }
};

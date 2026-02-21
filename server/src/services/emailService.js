const nodemailer = require('nodemailer');

const createTransporter = () => {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT, 10),
    secure: process.env.SMTP_PORT === '465',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
    tls: { rejectUnauthorized: false },
  });
};

const sendEmail = async ({ to, subject, html, text }) => {
  const transporter = createTransporter();
  const info = await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to,
    subject,
    html,
    text: text || html.replace(/<[^>]*>/g, ''),
  });
  return info;
};

const emailTemplates = {
  verifyEmail: (name, verifyUrl) => ({
    subject: 'Verify Your TaskBridge Email',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: #f9fafb;">
        <div style="background: white; border-radius: 12px; padding: 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
          <h1 style="color: #6366f1; margin: 0 0 8px;">TaskBridge</h1>
          <h2 style="color: #111827; margin: 0 0 24px;">Verify Your Email</h2>
          <p style="color: #374151;">Hi ${name},</p>
          <p style="color: #374151;">Welcome to TaskBridge! Please verify your email address to get started.</p>
          <a href="${verifyUrl}" style="display: inline-block; background: #6366f1; color: white; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; margin: 16px 0;">Verify Email Address</a>
          <p style="color: #6b7280; font-size: 14px;">This link expires in 24 hours.</p>
          <p style="color: #6b7280; font-size: 12px;">If you didn't create a TaskBridge account, you can ignore this email.</p>
        </div>
      </div>
    `,
  }),

  welcomeCredentials: (name, email, password, loginUrl, orgName) => ({
    subject: `Welcome to ${orgName} on TaskBridge`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: #f9fafb;">
        <div style="background: white; border-radius: 12px; padding: 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
          <h1 style="color: #6366f1; margin: 0 0 8px;">TaskBridge</h1>
          <h2 style="color: #111827;">You've been added to ${orgName}</h2>
          <p style="color: #374151;">Hi ${name},</p>
          <p style="color: #374151;">Your account has been created. Here are your credentials:</p>
          <div style="background: #f3f4f6; border-radius: 8px; padding: 16px; margin: 16px 0;">
            <p style="margin: 4px 0;"><strong>Email:</strong> ${email}</p>
            <p style="margin: 4px 0;"><strong>Temporary Password:</strong> <code style="background: #e5e7eb; padding: 2px 6px; border-radius: 4px;">${password}</code></p>
          </div>
          <p style="color: #ef4444; font-size: 14px;">⚠️ You must change your password on first login.</p>
          <a href="${loginUrl}" style="display: inline-block; background: #6366f1; color: white; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; margin: 16px 0;">Login to TaskBridge</a>
        </div>
      </div>
    `,
  }),

  taskSubmitted: (managerName, employeeName, taskTitle, projectName, hoursLogged, taskUrl) => ({
    subject: `Task Submitted for Review: ${taskTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: #f9fafb;">
        <div style="background: white; border-radius: 12px; padding: 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
          <h1 style="color: #6366f1; margin: 0 0 8px;">TaskBridge</h1>
          <h2 style="color: #111827;">Task Submitted for Review</h2>
          <p style="color: #374151;">Hi ${managerName},</p>
          <p style="color: #374151;"><strong>${employeeName}</strong> has submitted a task for your review.</p>
          <div style="background: #f3f4f6; border-radius: 8px; padding: 16px; margin: 16px 0;">
            <p style="margin: 4px 0;"><strong>Task:</strong> ${taskTitle}</p>
            <p style="margin: 4px 0;"><strong>Project:</strong> ${projectName}</p>
            <p style="margin: 4px 0;"><strong>Hours Logged:</strong> ${hoursLogged}h</p>
          </div>
          <a href="${taskUrl}" style="display: inline-block; background: #6366f1; color: white; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-weight: 600;">Review Task</a>
        </div>
      </div>
    `,
  }),

  taskApproved: (employeeName, taskTitle, projectName, ratingNote) => ({
    subject: `Task Approved: ${taskTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: #f9fafb;">
        <div style="background: white; border-radius: 12px; padding: 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
          <h1 style="color: #6366f1; margin: 0 0 8px;">TaskBridge</h1>
          <div style="background: #d1fae5; border-radius: 8px; padding: 12px 16px; margin-bottom: 16px;">
            <h2 style="color: #065f46; margin: 0;">✅ Task Approved!</h2>
          </div>
          <p style="color: #374151;">Hi ${employeeName},</p>
          <p style="color: #374151;">Your task has been approved.</p>
          <div style="background: #f3f4f6; border-radius: 8px; padding: 16px; margin: 16px 0;">
            <p style="margin: 4px 0;"><strong>Task:</strong> ${taskTitle}</p>
            <p style="margin: 4px 0;"><strong>Project:</strong> ${projectName}</p>
            ${ratingNote ? `<p style="margin: 4px 0;"><strong>Note:</strong> ${ratingNote}</p>` : ''}
          </div>
        </div>
      </div>
    `,
  }),

  taskChangesRequested: (employeeName, taskTitle, projectName, reason) => ({
    subject: `Revision Requested: ${taskTitle}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: #f9fafb;">
        <div style="background: white; border-radius: 12px; padding: 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
          <h1 style="color: #6366f1; margin: 0 0 8px;">TaskBridge</h1>
          <div style="background: #fef3c7; border-radius: 8px; padding: 12px 16px; margin-bottom: 16px;">
            <h2 style="color: #92400e; margin: 0;">🔄 Revision Requested</h2>
          </div>
          <p style="color: #374151;">Hi ${employeeName},</p>
          <p style="color: #374151;">Your manager has requested changes to your task.</p>
          <div style="background: #f3f4f6; border-radius: 8px; padding: 16px; margin: 16px 0;">
            <p style="margin: 4px 0;"><strong>Task:</strong> ${taskTitle}</p>
            <p style="margin: 4px 0;"><strong>Project:</strong> ${projectName}</p>
            <p style="margin: 8px 0 4px;"><strong>Reason:</strong></p>
            <p style="color: #374151; margin: 4px 0;">${reason}</p>
          </div>
        </div>
      </div>
    `,
  }),

  deadlineReminder: (userName, tasks, loginUrl) => ({
    subject: `Deadline Reminder: ${tasks.length} task(s) due soon`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: #f9fafb;">
        <div style="background: white; border-radius: 12px; padding: 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
          <h1 style="color: #6366f1; margin: 0 0 8px;">TaskBridge</h1>
          <h2 style="color: #111827;">⏰ Deadline Reminder</h2>
          <p style="color: #374151;">Hi ${userName},</p>
          <p style="color: #374151;">The following task(s) are due within 24 hours:</p>
          ${tasks.map((t) => `
            <div style="background: #fef3c7; border-left: 4px solid #f59e0b; border-radius: 0 8px 8px 0; padding: 12px 16px; margin: 8px 0;">
              <strong>${t.title}</strong><br/>
              <span style="color: #6b7280; font-size: 14px;">Project: ${t.projectName} | Due: ${new Date(t.deadline).toLocaleDateString()}</span>
            </div>
          `).join('')}
          <a href="${loginUrl}" style="display: inline-block; background: #6366f1; color: white; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; margin-top: 16px;">View Tasks</a>
        </div>
      </div>
    `,
  }),
};

module.exports = { sendEmail, emailTemplates };

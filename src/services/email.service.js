const crypto = require('crypto');
const logger = require('../utils/logger');
const { Resend } = require('resend');
const { getResetTokenTtlMs } = require('./password.service');
const { renderWaiverTemplate } = require('../utils/waiver');
const { createEmailUnsubscribeToken } = require('../utils/email-unsubscribe-token');
const { BUSINESS_TIME_ZONE, formatCriticalTime, normalizeTimeZone } = require('../utils/timezone');

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : { emails: { send: async () => ({ data: { skipped: true }, error: null }) } };

// PNG transparency is more consistently supported by email clients than WebP.
const LOGO_URL = 'https://raw.githubusercontent.com/4hprojects/helloRun/main/src/public/images/helloRun-icon.png';

function buildBrandedEmailHeader() {
  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FA9A4B" style="width:100%;background-color:#FA9A4B;background-image:linear-gradient(135deg,#FA9A4B 0%,#E0A46A 100%);">
      <tr>
        <td align="center" style="padding:32px 20px;text-align:center;">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">
            <tr>
              <td width="40" height="40" align="center" valign="middle" bgcolor="#ffffff" style="width:40px;height:40px;background-color:#ffffff;border-radius:50%;line-height:0;text-align:center;">
                <img src="${LOGO_URL}" alt="" width="30" height="32" style="display:block;width:30px;height:32px;margin:0 auto;border:0;" />
              </td>
              <td width="12" style="width:12px;font-size:0;line-height:0;">&nbsp;</td>
              <td valign="middle" style="color:#ffffff;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:24px;line-height:30px;font-weight:700;white-space:nowrap;">HelloRun</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>`;
}

// Send password reset email
exports.sendPasswordResetEmail = async (email, resetToken, firstName) => {
  const resetUrl = `${process.env.APP_URL}/reset-password/${resetToken}`;
  const expiryHours = getResetTokenTtlMs() / (1000 * 60 * 60);

  try {
    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: email,
      subject: 'Reset Your HelloRun Password',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>
            body {
              font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
              line-height: 1.6;
              color: #1e293b;
              background-color: #f8fafc;
              margin: 0;
              padding: 0;
            }
            .email-container {
              max-width: 600px;
              margin: 0 auto;
              background-color: #ffffff;
            }
            .content {
              padding: 40px 30px;
            }
            .greeting {
              font-size: 18px;
              font-weight: 600;
              color: #1e293b;
              margin-bottom: 20px;
            }
            .message {
              color: #64748b;
              margin-bottom: 30px;
              font-size: 15px;
            }
            .button-container {
              text-align: center;
              margin: 40px 0;
            }
            .reset-button {
              display: inline-block;
              background: linear-gradient(135deg, #FA9A4B 0%, #E0A46A 100%);
              color: #ffffff !important;
              text-decoration: none;
              padding: 16px 40px;
              border-radius: 8px;
              font-weight: 600;
              font-size: 16px;
              box-shadow: 0 4px 12px rgba(250, 154, 75, 0.3);
            }
            .reset-button:hover {
              box-shadow: 0 6px 16px rgba(250, 154, 75, 0.4);
            }
            .alternative-link {
              background-color: #f1f5f9;
              padding: 20px;
              border-radius: 8px;
              margin: 30px 0;
              word-break: break-all;
            }
            .alternative-link p {
              margin: 0 0 10px 0;
              color: #64748b;
              font-size: 13px;
            }
            .alternative-link a {
              color: #FA9A4B;
              font-size: 13px;
            }
            .security-notice {
              background-color: #fef3c7;
              border-left: 4px solid #f59e0b;
              padding: 15px 20px;
              margin: 30px 0;
              border-radius: 4px;
            }
            .security-notice p {
              margin: 5px 0;
              color: #92400e;
              font-size: 14px;
            }
            .footer {
              background-color: #f8fafc;
              padding: 30px;
              text-align: center;
              border-top: 1px solid #e2e8f0;
            }
            .footer p {
              color: #94a3b8;
              font-size: 13px;
              margin: 5px 0;
            }
            .footer a {
              color: #FA9A4B;
              text-decoration: none;
            }
          </style>
        </head>
        <body>
          <div class="email-container">
            ${buildBrandedEmailHeader()}
            
            <div class="content">
              <p class="greeting">Hi ${firstName || 'there'},</p>
              
              <p class="message">
                We received a request to reset your password for your HelloRun account. 
                Click the button below to create a new password.
              </p>
              
              <div class="button-container">
                <a href="${resetUrl}" class="reset-button">Reset Password</a>
              </div>
              
              <div class="alternative-link">
                <p>Or copy and paste this link into your browser:</p>
                <a href="${resetUrl}">${resetUrl}</a>
              </div>
              
              <div class="security-notice">
                <p><strong>⚠️ Security Notice:</strong></p>
                <p>• This link will expire in ${expiryHours} hour(s)</p>
                <p>• If you didn't request this reset, please ignore this email</p>
                <p>• Your password won't change until you create a new one</p>
              </div>
              
              <p class="message">
                Stay safe and keep running! 🏃‍♂️
              </p>
            </div>
            
            <div class="footer">
              <p><strong>HelloRun</strong></p>
              <p>Your running journey companion</p>
              <p style="margin-top: 20px;">
                <a href="${process.env.APP_URL}">Visit HelloRun</a> • 
                <a href="${process.env.APP_URL}/contact">Support</a>
              </p>
              <p style="margin-top: 20px; font-size: 12px;">
                This is an automated email. Please do not reply.
              </p>
            </div>
          </div>
        </body>
        </html>
      `
    });

    if (error) {
      logger.error('Resend email error:', error);
      throw new Error('Failed to send password reset email');
    }

    return data;
  } catch (error) {
    logger.error('Email service error:', error);
    throw error;
  }
};

// Send password reset confirmation email
exports.sendPasswordResetConfirmation = async (email, firstName) => {
  try {
    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: email,
      subject: 'Your HelloRun Password Has Been Reset',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>
            body {
              font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
              line-height: 1.6;
              color: #1e293b;
              background-color: #f8fafc;
              margin: 0;
              padding: 0;
            }
            .email-container {
              max-width: 600px;
              margin: 0 auto;
              background-color: #ffffff;
            }
            .content {
              padding: 40px 30px;
            }
            .success-icon {
              width: 64px;
              height: 64px;
              background: #d1fae5;
              border-radius: 50%;
              display: flex;
              align-items: center;
              justify-content: center;
              margin: 0 auto 30px;
              font-size: 32px;
            }
            .greeting {
              font-size: 18px;
              font-weight: 600;
              color: #1e293b;
              margin-bottom: 20px;
            }
            .message {
              color: #64748b;
              margin-bottom: 20px;
              font-size: 15px;
            }
            .security-notice {
              background-color: #dbeafe;
              border-left: 4px solid #3b82f6;
              padding: 15px 20px;
              margin: 30px 0;
              border-radius: 4px;
            }
            .security-notice p {
              margin: 5px 0;
              color: #1e40af;
              font-size: 14px;
            }
            .button-container {
              text-align: center;
              margin: 40px 0;
            }
            .login-button {
              display: inline-block;
              background: linear-gradient(135deg, #FA9A4B 0%, #E0A46A 100%);
              color: #ffffff !important;
              text-decoration: none;
              padding: 16px 40px;
              border-radius: 8px;
              font-weight: 600;
              font-size: 16px;
              box-shadow: 0 4px 12px rgba(250, 154, 75, 0.3);
            }
            .footer {
              background-color: #f8fafc;
              padding: 30px;
              text-align: center;
              border-top: 1px solid #e2e8f0;
            }
            .footer p {
              color: #94a3b8;
              font-size: 13px;
              margin: 5px 0;
            }
            .footer a {
              color: #FA9A4B;
              text-decoration: none;
            }
          </style>
        </head>
        <body>
          <div class="email-container">
            ${buildBrandedEmailHeader()}
            
            <div class="content">
              <div class="success-icon">✓</div>
              
              <p class="greeting">Hi ${firstName || 'there'},</p>
              
              <p class="message">
                Your password has been successfully reset! You can now log in to your 
                HelloRun account with your new password.
              </p>
              
              <div class="button-container">
                <a href="${process.env.APP_URL}/login" class="login-button">Log In Now</a>
              </div>
              
              <div class="security-notice">
                <p><strong>🔒 Security Reminder:</strong></p>
                <p>• If you didn't make this change, please contact us immediately</p>
                <p>• Keep your password secure and don't share it with anyone</p>
                <p>• Consider using a password manager for better security</p>
              </div>
              
              <p class="message">
                Happy running! 🏃‍♂️
              </p>
            </div>
            
            <div class="footer">
              <p><strong>HelloRun</strong></p>
              <p>Your running journey companion</p>
              <p style="margin-top: 20px;">
                <a href="${process.env.APP_URL}">Visit HelloRun</a> • 
                <a href="${process.env.APP_URL}/contact">Support</a>
              </p>
              <p style="margin-top: 20px; font-size: 12px;">
                This is an automated email. Please do not reply.
              </p>
            </div>
          </div>
        </body>
        </html>
      `
    });

    if (error) {
      logger.error('Resend confirmation email error:', error);
      throw new Error('Failed to send confirmation email');
    }

    return data;
  } catch (error) {
    logger.error('Email service error:', error);
    throw error;
  }
};

// Send email verification
exports.sendVerificationEmail = async (email, verificationToken, firstName, role) => {
  const verificationUrl = `${process.env.APP_URL}/verify-email/${verificationToken}`;
  
  // Customize message based on role
  const nextSteps = role === 'organiser'
    ? '<p>After verification, you\'ll complete your organizer profile by uploading business documents.</p>'
    : '<p>After verification, you can start browsing and registering for events!</p>';

  try {
    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: email,
      subject: 'Verify Your HelloRun Email',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>
            body {
              font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
              line-height: 1.6;
              color: #1e293b;
              background-color: #f8fafc;
              margin: 0;
              padding: 0;
            }
            .email-container {
              max-width: 600px;
              margin: 0 auto;
              background-color: #ffffff;
            }
            .content {
              padding: 40px 30px;
            }
            .greeting {
              font-size: 18px;
              font-weight: 600;
              color: #1e293b;
              margin-bottom: 20px;
            }
            .message {
              color: #64748b;
              margin-bottom: 20px;
              font-size: 15px;
            }
            .button-container {
              text-align: center;
              margin: 40px 0;
            }
            .verify-button {
              display: inline-block;
              background: linear-gradient(135deg, #FA9A4B 0%, #E0A46A 100%);
              color: #ffffff !important;
              text-decoration: none;
              padding: 16px 40px;
              border-radius: 8px;
              font-weight: 600;
              font-size: 16px;
              box-shadow: 0 4px 12px rgba(250, 154, 75, 0.3);
            }
            .alternative-link {
              background-color: #f1f5f9;
              padding: 20px;
              border-radius: 8px;
              margin: 30px 0;
              word-break: break-all;
            }
            .alternative-link p {
              margin: 0 0 10px 0;
              color: #64748b;
              font-size: 13px;
            }
            .alternative-link a {
              color: #FA9A4B;
              font-size: 13px;
            }
            .security-notice {
              background-color: #fef3c7;
              border-left: 4px solid #f59e0b;
              padding: 15px 20px;
              margin: 30px 0;
              border-radius: 4px;
            }
            .security-notice p {
              margin: 5px 0;
              color: #92400e;
              font-size: 14px;
            }
            .footer {
              background-color: #f8fafc;
              padding: 30px;
              text-align: center;
              border-top: 1px solid #e2e8f0;
            }
            .footer p {
              color: #94a3b8;
              font-size: 13px;
              margin: 5px 0;
            }
            .footer a {
              color: #FA9A4B;
              text-decoration: none;
            }
          </style>
        </head>
        <body>
          <div class="email-container">
            ${buildBrandedEmailHeader()}
            
            <div class="content">
              <p class="greeting">Hi ${firstName || 'there'},</p>
              
              <p class="message">
                Welcome to HelloRun! Please verify your email address to activate your account.
              </p>
              
              ${nextSteps}
              
              <div class="button-container">
                <a href="${verificationUrl}" class="verify-button">Verify Email Address</a>
              </div>
              
              <div class="alternative-link">
                <p>Or copy and paste this link into your browser:</p>
                <a href="${verificationUrl}">${verificationUrl}</a>
              </div>
              
              <div class="security-notice">
                <p><strong>⚠️ Security Notice:</strong></p>
                <p>• This link will expire in 24 hours</p>
                <p>• If you didn't create this account, please ignore this email</p>
              </div>
            </div>
            
            <div class="footer">
              <p><strong>HelloRun</strong></p>
              <p>Your running journey companion</p>
              <p style="margin-top: 20px;">
                <a href="${process.env.APP_URL}">Visit HelloRun</a> • 
                <a href="${process.env.APP_URL}/contact">Support</a>
              </p>
              <p style="margin-top: 20px; font-size: 12px;">
                This is an automated email. Please do not reply.
              </p>
            </div>
          </div>
        </body>
        </html>
      `
    });

    if (error) {
      throw new Error('Failed to send verification email');
    }

    return data;
  } catch (error) {
    logger.error('Email service error:', error);
    throw error;
  }
};

// ========================================
// NEW ORGANIZER APPLICATION EMAIL TEMPLATES
// ========================================

// Send organizer application submitted email
exports.sendApplicationSubmittedEmail = async (email, firstName, applicationId) => {
  try {
    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: email,
      subject: 'Application Received - HelloRun Organizer',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>
            body {
              font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
              line-height: 1.6;
              color: #1e293b;
              background-color: #f8fafc;
              margin: 0;
              padding: 0;
            }
            .email-container {
              max-width: 600px;
              margin: 0 auto;
              background-color: #ffffff;
            }
            .content {
              padding: 40px 30px;
            }
            .greeting {
              font-size: 18px;
              font-weight: 600;
              color: #1e293b;
              margin-bottom: 20px;
            }
            .message {
              color: #64748b;
              margin-bottom: 20px;
              font-size: 15px;
            }
            .app-id-box {
              background: #f8fafc;
              padding: 20px;
              border-left: 4px solid #FA9A4B;
              margin: 30px 0;
              border-radius: 4px;
            }
            .app-id-box p {
              margin: 5px 0;
              color: #1e293b;
              font-size: 14px;
            }
            .app-id-box strong {
              color: #FA9A4B;
            }
            .timeline {
              margin: 30px 0;
            }
            .timeline h3 {
              color: #1e293b;
              font-size: 16px;
              margin-bottom: 15px;
            }
            .timeline-item {
              padding: 15px 0 15px 30px;
              border-left: 2px solid #e2e8f0;
              position: relative;
            }
            .timeline-item.active {
              border-color: #FA9A4B;
            }
            .timeline-item strong {
              display: block;
              color: #1e293b;
              font-size: 14px;
              margin-bottom: 5px;
            }
            .timeline-item.active strong {
              color: #FA9A4B;
            }
            .timeline-item small {
              color: #64748b;
              font-size: 13px;
            }
            .button-container {
              text-align: center;
              margin: 40px 0;
            }
            .status-button {
              display: inline-block;
              background: linear-gradient(135deg, #FA9A4B 0%, #E0A46A 100%);
              color: #ffffff !important;
              text-decoration: none;
              padding: 16px 40px;
              border-radius: 8px;
              font-weight: 600;
              font-size: 16px;
              box-shadow: 0 4px 12px rgba(250, 154, 75, 0.3);
            }
            .footer {
              background-color: #f8fafc;
              padding: 30px;
              text-align: center;
              border-top: 1px solid #e2e8f0;
            }
            .footer p {
              color: #94a3b8;
              font-size: 13px;
              margin: 5px 0;
            }
            .footer a {
              color: #FA9A4B;
              text-decoration: none;
            }
          </style>
        </head>
        <body>
          <div class="email-container">
            ${buildBrandedEmailHeader()}
            
            <div class="content">
              <p class="greeting">Hi ${firstName},</p>
              
              <p class="message">
                🎉 Thank you for applying to become a HelloRun organizer! We've received your application and it's now under review.
              </p>
              
              <div class="app-id-box">
                <p><strong>Application ID:</strong> ${applicationId}</p>
                <p><strong>Submitted:</strong> ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
              </div>

              <div class="timeline">
                <h3>What happens next?</h3>
                <div class="timeline-item active">
                  <strong>✓ Application Submitted</strong>
                  <small>Your documents are with our team</small>
                </div>
                <div class="timeline-item">
                  <strong>Under Review</strong>
                  <small>We'll verify your documents (1-3 business days)</small>
                </div>
                <div class="timeline-item">
                  <strong>Decision</strong>
                  <small>You'll receive an email with our decision</small>
                </div>
              </div>

              <p class="message">
                You can check your application status anytime:
              </p>
              
              <div class="button-container">
                <a href="${process.env.APP_URL}/organizer/application-status" class="status-button">Check Status</a>
              </div>

              <p style="margin-top: 30px; font-size: 14px; color: #64748b;">
                <strong>Need help?</strong> Reply to this email or contact us at support@hellorun.online
              </p>
            </div>
            
            <div class="footer">
              <p><strong>HelloRun</strong></p>
              <p>Your running journey companion</p>
              <p style="margin-top: 20px;">
                <a href="${process.env.APP_URL}">Visit HelloRun</a> • 
                <a href="${process.env.APP_URL}/contact">Support</a>
              </p>
              <p style="margin-top: 20px; font-size: 12px;">
                This is an automated email. Please do not reply.
              </p>
            </div>
          </div>
        </body>
        </html>
      `
    });

    if (error) {
      throw new Error('Failed to send application submitted email');
    }

    return data;
  } catch (error) {
    logger.error('Email service error:', error);
    throw error;
  }
};

// Send organizer application approved email
exports.sendApplicationApprovedEmail = async (email, firstName) => {
  try {
    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: email,
      subject: 'Congratulations! Your Application is Approved - HelloRun',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>
            body {
              font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
              line-height: 1.6;
              color: #1e293b;
              background-color: #f8fafc;
              margin: 0;
              padding: 0;
            }
            .email-container {
              max-width: 600px;
              margin: 0 auto;
              background-color: #ffffff;
            }
            .content {
              padding: 40px 30px;
            }
            .success-banner {
              background: linear-gradient(135deg, #10b981 0%, #059669 100%);
              color: white;
              padding: 30px;
              text-align: center;
              border-radius: 10px;
              margin: 20px 0;
            }
            .success-banner h2 {
              margin: 10px 0;
              font-size: 24px;
            }
            .success-banner p {
              margin: 0;
              font-size: 16px;
            }
            .greeting {
              font-size: 18px;
              font-weight: 600;
              color: #1e293b;
              margin-bottom: 20px;
            }
            .message {
              color: #64748b;
              margin-bottom: 20px;
              font-size: 15px;
            }
            .features {
              background: #f8fafc;
              padding: 20px;
              border-radius: 8px;
              margin: 20px 0;
            }
            .features h3 {
              margin-top: 0;
              color: #1e293b;
              font-size: 16px;
            }
            .feature-item {
              padding: 10px 0;
              display: flex;
              align-items: start;
              gap: 10px;
            }
            .feature-icon {
              color: #10b981;
              font-size: 20px;
            }
            .button-container {
              text-align: center;
              margin: 40px 0;
            }
            .create-button {
              display: inline-block;
              background: linear-gradient(135deg, #FA9A4B 0%, #E0A46A 100%);
              color: #ffffff !important;
              text-decoration: none;
              padding: 16px 40px;
              border-radius: 8px;
              font-weight: 600;
              font-size: 16px;
              box-shadow: 0 4px 12px rgba(250, 154, 75, 0.3);
            }
            .footer {
              background-color: #f8fafc;
              padding: 30px;
              text-align: center;
              border-top: 1px solid #e2e8f0;
            }
            .footer p {
              color: #94a3b8;
              font-size: 13px;
              margin: 5px 0;
            }
            .footer a {
              color: #FA9A4B;
              text-decoration: none;
            }
          </style>
        </head>
        <body>
          <div class="email-container">
            ${buildBrandedEmailHeader()}
            
            <div class="content">
              <div class="success-banner">
                <div style="font-size: 48px; margin-bottom: 10px;">🎉</div>
                <h2>Congratulations!</h2>
                <p>Your organizer application has been approved</p>
              </div>

              <p class="greeting">Hi ${firstName},</p>
              
              <p class="message">
                Great news! Your application to become a HelloRun organizer has been <strong>approved</strong>. 
                You can now start creating and managing events on our platform.
              </p>

              <div class="features">
                <h3>What you can do now:</h3>
                <div class="feature-item">
                  <span class="feature-icon">✓</span>
                  <span>Create unlimited running events</span>
                </div>
                <div class="feature-item">
                  <span class="feature-icon">✓</span>
                  <span>Manage registrations and participants</span>
                </div>
                <div class="feature-item">
                  <span class="feature-icon">✓</span>
                  <span>Track event performance with analytics</span>
                </div>
                <div class="feature-item">
                  <span class="feature-icon">✓</span>
                  <span>Access automated timing and results</span>
                </div>
              </div>

              <p class="message">
                Ready to get started? Create your first event:
              </p>
              
              <div class="button-container">
                <a href="${process.env.APP_URL}/organizer/create-event" class="create-button">Create Your First Event</a>
              </div>

              <p style="margin-top: 30px; font-size: 14px; color: #64748b;">
                <strong>Need help getting started?</strong> Check out our organizer guide or contact us at support@hellorun.online
              </p>
            </div>
            
            <div class="footer">
              <p><strong>HelloRun</strong></p>
              <p>Your running journey companion</p>
              <p style="margin-top: 20px;">
                <a href="${process.env.APP_URL}">Visit HelloRun</a> • 
                <a href="${process.env.APP_URL}/contact">Support</a>
              </p>
              <p style="margin-top: 20px; font-size: 12px;">
                This is an automated email. Please do not reply.
              </p>
            </div>
          </div>
        </body>
        </html>
      `
    });

    if (error) {
      throw new Error('Failed to send application approved email');
    }

    return data;
  } catch (error) {
    logger.error('Email service error:', error);
    throw error;
  }
};

// Send organizer application rejected email
exports.sendApplicationRejectedEmail = async (email, firstName, reason) => {
  try {
    const { data, error} = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: email,
      subject: 'Update on Your Organizer Application - HelloRun',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>
            body {
              font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
              line-height: 1.6;
              color: #1e293b;
              background-color: #f8fafc;
              margin: 0;
              padding: 0;
            }
            .email-container {
              max-width: 600px;
              margin: 0 auto;
              background-color: #ffffff;
            }
            .content {
              padding: 40px 30px;
            }
            .greeting {
              font-size: 18px;
              font-weight: 600;
              color: #1e293b;
              margin-bottom: 20px;
            }
            .message {
              color: #64748b;
              margin-bottom: 20px;
              font-size: 15px;
            }
            .reason-box {
              background: #fef3c7;
              border-left: 4px solid #f59e0b;
              padding: 20px;
              margin: 30px 0;
              border-radius: 4px;
            }
            .reason-box strong {
              display: block;
              color: #92400e;
              margin-bottom: 10px;
            }
            .reason-box p {
              color: #92400e;
              margin: 0;
            }
            .button-container {
              text-align: center;
              margin: 40px 0;
            }
            .reapply-button {
              display: inline-block;
              background: linear-gradient(135deg, #FA9A4B 0%, #E0A46A 100%);
              color: #ffffff !important;
              text-decoration: none;
              padding: 16px 40px;
              border-radius: 8px;
              font-weight: 600;
              font-size: 16px;
              box-shadow: 0 4px 12px rgba(250, 154, 75, 0.3);
            }
            .footer {
              background-color: #f8fafc;
              padding: 30px;
              text-align: center;
              border-top: 1px solid #e2e8f0;
            }
            .footer p {
              color: #94a3b8;
              font-size: 13px;
              margin: 5px 0;
            }
            .footer a {
              color: #FA9A4B;
              text-decoration: none;
            }
          </style>
        </head>
        <body>
          <div class="email-container">
            ${buildBrandedEmailHeader()}
            
            <div class="content">
              <p class="greeting">Hi ${firstName},</p>
              
              <p class="message">
                Thank you for your interest in becoming a HelloRun organizer. After careful review, 
                we're unable to approve your application at this time.
              </p>

              <div class="reason-box">
                <strong>Reason:</strong>
                <p>${reason}</p>
              </div>

              <p class="message">
                We encourage you to address the concerns mentioned above and reapply. 
                You can submit a new application anytime:
              </p>
              
              <div class="button-container">
                <a href="${process.env.APP_URL}/organizer/complete-profile" class="reapply-button">Reapply Now</a>
              </div>

              <p style="margin-top: 30px; font-size: 14px; color: #64748b;">
                <strong>Questions?</strong> We're here to help. Contact us at support@hellorun.online
              </p>
            </div>
            
            <div class="footer">
              <p><strong>HelloRun</strong></p>
              <p>Your running journey companion</p>
              <p style="margin-top: 20px;">
                <a href="${process.env.APP_URL}">Visit HelloRun</a> • 
                <a href="${process.env.APP_URL}/contact">Support</a>
              </p>
              <p style="margin-top: 20px; font-size: 12px;">
                This is an automated email. Please do not reply.
              </p>
            </div>
          </div>
        </body>
        </html>
      `
    });

    if (error) {
      throw new Error('Failed to send application rejected email');
    }

    return data;
  } catch (error) {
    logger.error('Email service error:', error);
    throw error;
  }
};

async function sendRunnerEmail(to, subject, html) {
  const { data, error } = await resend.emails.send({ from: process.env.EMAIL_FROM, to, subject, html });
  if (error) {
    logger.error('Runner email failed:', error);
    throw new Error('Failed to send runner email');
  }
  return data;
}

exports.sendEventRegistrationConfirmationEmail = (email, payload = {}) => sendRunnerEmail(
  email, `You're in: ${payload.eventTitle}`, buildEventRegistrationConfirmationEmailHtml(payload)
);

exports.sendMerchOfferEmail = (email, payload = {}) => sendRunnerEmail(
  email, `Merch for ${payload.eventTitle}`, buildMerchOfferEmailHtml(payload)
);

exports.sendPaymentOrderEmail = (email, payload = {}) => sendRunnerEmail(
  email, getPaymentOrderSubject(payload), buildPaymentOrderEmailHtml(payload)
);

exports.sendPaymentProofSubmittedEmailToOrganizer = async (
  organizerEmail,
  organizerFirstName,
  runnerName,
  eventTitle,
  confirmationCode
) => {
  try {
    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: organizerEmail,
      subject: `Payment Receipt Submitted: ${eventTitle}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#1f2937;line-height:1.5;">
          <h2 style="margin:0 0 12px;color:#0f172a;">Payment Receipt Needs Review</h2>
          <p>Hi ${escapeHtml(organizerFirstName || 'Organizer')},</p>
          <p>${escapeHtml(runnerName || 'A runner')} submitted a payment receipt for <strong>${escapeHtml(eventTitle || 'an event')}</strong>.</p>
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px 14px;margin:16px 0;">
            <p style="margin:0;"><strong>Confirmation Code:</strong> ${escapeHtml(confirmationCode || 'N/A')}</p>
          </div>
          <p>Review the submission in your organizer registrants dashboard.</p>
        </div>
      `
    });

    if (error) {
      throw new Error('Failed to send payment receipt submission email to organizer');
    }

    return data;
  } catch (error) {
    logger.error('Email service error:', error);
    throw error;
  }
};

exports.sendPaymentApprovedEmailToRunner = (email, payload = {}) => sendRunnerEmail(
  email, `Payment confirmed: ${payload.eventTitle}`, buildPaymentApprovedEmailHtml(payload)
);

exports.sendEventPublishedEmailToOrganizer = async (
  organizerEmail,
  organizerFirstName,
  eventTitle,
  eventUrl,
  approvalNote
) => {
  if (!process.env.RESEND_API_KEY) {
    return { skipped: true };
  }
  try {
    const noteText = escapeHtml(approvalNote || '');
    const eventLink = eventUrl
      ? `<p><a href="${escapeHtml(eventUrl)}" style="color:#c2410c;">View the public event page</a></p>`
      : '';
    const noteBlock = noteText
      ? `<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px 14px;margin:16px 0;">
            <p style="margin:0;"><strong>Admin note:</strong> ${noteText}</p>
          </div>`
      : '';

    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: organizerEmail,
      subject: `Event Published: ${eventTitle || 'HelloRun Event'}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#1f2937;line-height:1.5;">
          <h2 style="margin:0 0 12px;color:#166534;">Event Published</h2>
          <p>Hi ${escapeHtml(organizerFirstName || 'Organizer')},</p>
          <p>Your event <strong>${escapeHtml(eventTitle || 'your event')}</strong> has been approved and published.</p>
          ${noteBlock}
          ${eventLink}
          <p>You can manage registrants, badges, and event settings from your organiser dashboard.</p>
        </div>
      `
    });

    if (error) {
      throw new Error('Failed to send event published email');
    }

    return data;
  } catch (error) {
    logger.error('Email service error:', error);
    throw error;
  }
};

/**
 * Escape a free-text message and keep its line breaks.
 *
 * These two senders relay text written by one user to another, so escaping is not
 * optional; converting newlines afterwards keeps the message readable without
 * reintroducing markup.
 */
function escapeMessageBody(value) {
  return escapeHtml(value).replace(/\r?\n/g, '<br>');
}

exports.sendGuestRegistrationConfirmationEmail = async (
  guestEmail,
  { firstName, eventTitle, confirmationCode, manageUrl, amountDueText, paymentUrl } = {}
) => {
  try {
    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: guestEmail,
      subject: `You are registered for ${eventTitle || 'your event'}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#1f2937;line-height:1.5;">
          <h2 style="margin:0 0 12px;color:#17623f;">You are registered</h2>
          <p>Hi ${escapeHtml(firstName || 'there')},</p>
          <p>You are registered for <strong>${escapeHtml(eventTitle || 'your event')}</strong>.</p>
          <div style="background:#f4f8f5;border:1px solid #dfe7e2;border-radius:8px;padding:12px 14px;margin:16px 0;">
            <p style="margin:0 0 8px;"><strong>Confirmation Code:</strong> ${escapeHtml(confirmationCode || 'N/A')}</p>
            ${amountDueText ? `<p style="margin:0;"><strong>Amount due:</strong> ${escapeHtml(amountDueText)}</p>` : ''}
          </div>
          ${amountDueText ? `<p><a href="${escapeHtml(paymentUrl || '')}" style="color:#17623f;font-weight:bold;">Pay and upload your receipt</a></p>` : ''}
          <p><a href="${escapeHtml(manageUrl || '')}" style="color:#17623f;font-weight:bold;">View your registration</a></p>
          <p style="color:#627067;font-size:.9em;">
            Keep this email. That link is the only way to reach your registration without a
            HelloRun account, and we cannot resend the same one — we would have to issue a
            new link. Do not forward it: anyone who has it can see your registration.
          </p>
        </div>
      `
    });

    if (error) {
      throw new Error('Failed to send guest registration confirmation email');
    }

    return data;
  } catch (error) {
    logger.error('Email service error:', error);
    throw error;
  }
};

exports.sendWaitlistOfferEmail = async (
  recipientEmail,
  { firstName, eventTitle, categoryLabel, offerUrl, expiresAt } = {}
) => {
  try {
    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: recipientEmail,
      subject: `A slot has opened for ${eventTitle || 'your event'}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#1f2937;line-height:1.5;">
          <h2 style="margin:0 0 12px;color:#17623f;">A slot has opened</h2>
          <p>Hi ${escapeHtml(firstName || 'there')},</p>
          <p>
            A slot has opened for <strong>${escapeHtml(eventTitle || 'your event')}</strong>${
              categoryLabel ? ` in <strong>${escapeHtml(categoryLabel)}</strong>` : ''
            }, and it is being held for you.
          </p>
          <div style="background:#f4f8f5;border:1px solid #dfe7e2;border-radius:8px;padding:12px 14px;margin:16px 0;">
            <p style="margin:0;"><a href="${escapeHtml(offerUrl || '')}" style="color:#17623f;font-weight:bold;">Take this slot</a></p>
          </div>
          <p style="color:#627067;font-size:.9em;">
            ${
              expiresAt
                ? `This offer expires on <strong>${escapeHtml(expiresAt)}</strong>.`
                : 'This offer expires.'
            }
            After that the slot passes to the next person waiting, so it will not be held
            indefinitely. Do not forward this link: anyone who has it can take the slot.
          </p>
        </div>
      `
    });

    if (error) {
      throw new Error('Failed to send waitlist offer email');
    }

    return data;
  } catch (error) {
    logger.error('Email service error:', error);
    throw error;
  }
};

exports.sendRegistrationTransferInviteEmail = async (
  recipientEmail,
  { firstName, fromName, eventTitle, transferUrl, expiresAt } = {}
) => {
  try {
    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: recipientEmail,
      subject: `${fromName || 'Someone'} wants to transfer their ${eventTitle || 'event'} entry to you`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#1f2937;line-height:1.5;">
          <h2 style="margin:0 0 12px;color:#17623f;">An entry is being transferred to you</h2>
          <p>Hi ${escapeHtml(firstName || 'there')},</p>
          <p>
            <strong>${escapeHtml(fromName || 'Someone')}</strong> would like to transfer their entry for
            <strong>${escapeHtml(eventTitle || 'an event')}</strong> to you. To take it, confirm your
            details and sign the event waiver yourself — a waiver cannot be handed on.
          </p>
          <div style="background:#f4f8f5;border:1px solid #dfe7e2;border-radius:8px;padding:12px 14px;margin:16px 0;">
            <p style="margin:0;"><a href="${escapeHtml(transferUrl || '')}" style="color:#17623f;font-weight:bold;">Take this entry</a></p>
          </div>
          <p style="color:#627067;font-size:.9em;">
            ${expiresAt ? `This link expires on <strong>${escapeHtml(expiresAt)}</strong>.` : 'This link expires.'}
            HelloRun does not move any payment as part of a transfer — settle anything owed
            directly with ${escapeHtml(fromName || 'them')}. Do not forward this link: anyone
            who has it can take the entry.
          </p>
        </div>
      `
    });

    if (error) {
      throw new Error('Failed to send registration transfer invite email');
    }

    return data;
  } catch (error) {
    logger.error('Email service error:', error);
    throw error;
  }
};

exports.sendEventCoOrganizerInviteEmail = async (
  recipientEmail,
  { firstName, eventTitle, invitationUrl, expiresAt } = {}
) => {
  try {
    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: recipientEmail,
      subject: `Co-organizer invitation: ${eventTitle || 'HelloRun event'}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#1f2937;line-height:1.5;">
          <h2 style="margin:0 0 12px;color:#17623f;">You are invited to co-organize an event</h2>
          <p>Hi ${escapeHtml(firstName || 'there')},</p>
          <p>You have been invited to help manage <strong>${escapeHtml(eventTitle || 'a HelloRun event')}</strong>.</p>
          <p>After accepting, you can use the organizer workspace for this event while keeping your runner account.</p>
          <div style="background:#f4f8f5;border:1px solid #dfe7e2;border-radius:8px;padding:12px 14px;margin:16px 0;">
            <p style="margin:0;"><a href="${escapeHtml(invitationUrl || '')}" style="color:#17623f;font-weight:bold;">Review invitation</a></p>
          </div>
          <p style="color:#627067;font-size:.9em;">${expiresAt ? `This invitation expires on <strong>${escapeHtml(expiresAt)}</strong>.` : 'This invitation expires.'} Sign in with the invited email address. Do not forward this link.</p>
        </div>
      `
    });
    if (error) throw new Error('Failed to send co-organizer invitation email');
    return data;
  } catch (error) {
    logger.error('Email service error:', error);
    throw error;
  }
};

exports.sendEventAnnotatorInviteEmail = async (
  recipientEmail,
  { firstName, eventTitle, invitationUrl, expiresAt } = {}
) => {
  try {
    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: recipientEmail,
      subject: `Proof annotator invitation: ${eventTitle || 'HelloRun event'}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#1f2937;line-height:1.5;">
          <h2 style="margin:0 0 12px;color:#17623f;">You are invited to check run proofs</h2>
          <p>Hi ${escapeHtml(firstName || 'there')},</p>
          <p>You have been invited to check run proofs for <strong>${escapeHtml(eventTitle || 'a HelloRun event')}</strong>.</p>
          <p>After accepting, you can compare entries with their proof and suggest corrections. You cannot approve or reject entries.</p>
          <div style="background:#f4f8f5;border:1px solid #dfe7e2;border-radius:8px;padding:12px 14px;margin:16px 0;">
            <p style="margin:0;"><a href="${escapeHtml(invitationUrl || '')}" style="color:#17623f;font-weight:bold;">Review invitation</a></p>
          </div>
          <p style="color:#627067;font-size:.9em;">${expiresAt ? `This invitation expires on <strong>${escapeHtml(expiresAt)}</strong>.` : 'This invitation expires.'} Sign in with the invited email address. Do not forward this link.</p>
        </div>
      `
    });
    if (error) throw new Error('Failed to send annotator invitation email');
    return data;
  } catch (error) {
    logger.error('Email service error:', error);
    throw error;
  }
};

exports.sendRegistrationTransferCompletedEmail = async (
  recipientEmail,
  { firstName, eventTitle, confirmationCode, manageUrl } = {}
) => {
  try {
    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: recipientEmail,
      subject: `This entry is now yours: ${eventTitle || 'your event'}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#1f2937;line-height:1.5;">
          <h2 style="margin:0 0 12px;color:#17623f;">The entry is yours</h2>
          <p>Hi ${escapeHtml(firstName || 'there')},</p>
          <p>The transfer for <strong>${escapeHtml(eventTitle || 'your event')}</strong> is complete and the entry now belongs to you.</p>
          <div style="background:#f4f8f5;border:1px solid #dfe7e2;border-radius:8px;padding:12px 14px;margin:16px 0;">
            <p style="margin:0 0 8px;"><strong>Confirmation Code:</strong> ${escapeHtml(confirmationCode || 'N/A')}</p>
            ${manageUrl ? `<p style="margin:0;"><a href="${escapeHtml(manageUrl)}" style="color:#17623f;font-weight:bold;">View your registration</a></p>` : ''}
          </div>
          ${manageUrl ? `<p style="color:#627067;font-size:.9em;">
            Keep this email. That link is the only way to reach your registration without a
            HelloRun account, and we cannot resend the same one — we would have to issue a
            new link. Do not forward it: anyone who has it can see your registration.
          </p>` : ''}
        </div>
      `
    });

    if (error) {
      throw new Error('Failed to send registration transfer completed email');
    }

    return data;
  } catch (error) {
    logger.error('Email service error:', error);
    throw error;
  }
};

exports.sendRunnerContactEmailToOrganizer = async (
  organizerEmail,
  { senderName, senderEmail, eventTitle, subject, message, replyTo } = {}
) => {
  try {
    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: organizerEmail,
      // The whole point of the relay: the organiser replies to the runner, not to us.
      reply_to: replyTo || senderEmail || undefined,
      subject: subject || `Message about ${eventTitle || 'your event'}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#1f2937;line-height:1.5;">
          <h2 style="margin:0 0 12px;color:#17623f;">Message from a runner</h2>
          <p><strong>${escapeHtml(senderName || 'A HelloRun runner')}</strong> sent you a message about <strong>${escapeHtml(eventTitle || 'your event')}</strong>.</p>
          <div style="background:#f4f8f5;border:1px solid #dfe7e2;border-radius:8px;padding:12px 14px;margin:16px 0;">
            ${escapeMessageBody(message)}
          </div>
          <p style="color:#627067;font-size:.9em;">Reply to this email to answer ${escapeHtml(senderName || 'the runner')} directly.</p>
        </div>
      `
    });

    if (error) {
      throw new Error('Failed to send runner contact email');
    }

    return data;
  } catch (error) {
    logger.error('Email service error:', error);
    throw error;
  }
};

exports.sendOrganizerDirectMessageEmail = async (
  runnerEmail,
  { firstName, organiserName, eventTitle, subject, message, replyTo } = {}
) => {
  try {
    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: runnerEmail,
      reply_to: replyTo || undefined,
      subject: subject || `Message about ${eventTitle || 'your event'}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#1f2937;line-height:1.5;">
          <h2 style="margin:0 0 12px;color:#17623f;">Message from the organizer</h2>
          <p>Hi ${escapeHtml(firstName || 'Runner')},</p>
          <p><strong>${escapeHtml(organiserName || 'The event organizer')}</strong> sent you a message about <strong>${escapeHtml(eventTitle || 'your event')}</strong>.</p>
          <div style="background:#f4f8f5;border:1px solid #dfe7e2;border-radius:8px;padding:12px 14px;margin:16px 0;">
            ${escapeMessageBody(message)}
          </div>
          <p style="color:#627067;font-size:.9em;">Reply to this email to answer the organizer directly.</p>
        </div>
      `
    });

    if (error) {
      throw new Error('Failed to send organizer direct message email');
    }

    return data;
  } catch (error) {
    logger.error('Email service error:', error);
    throw error;
  }
};

exports.sendRegistrationCancelledEmailToRunner = async (
  runnerEmail,
  runnerFirstName,
  eventTitle,
  confirmationCode,
  cancellationReason
) => {
  try {
    const reasonText = escapeHtml(cancellationReason || '');

    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: runnerEmail,
      subject: `Registration Cancelled: ${eventTitle}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#1f2937;line-height:1.5;">
          <h2 style="margin:0 0 12px;color:#991b1b;">Registration Cancelled</h2>
          <p>Hi ${escapeHtml(runnerFirstName || 'Runner')},</p>
          <p>Your registration for <strong>${escapeHtml(eventTitle || 'your event')}</strong> has been cancelled by the organizer.</p>
          <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:12px 14px;margin:16px 0;">
            <p style="margin:0 0 8px;"><strong>Confirmation Code:</strong> ${escapeHtml(confirmationCode || 'N/A')}</p>
            ${reasonText ? `<p style="margin:0;"><strong>Reason:</strong> ${reasonText}</p>` : ''}
          </div>
          <p>If you believe this was a mistake, please contact the event organizer directly.</p>
        </div>
      `
    });

    if (error) {
      throw new Error('Failed to send registration cancelled email');
    }

    return data;
  } catch (error) {
    logger.error('Email service error:', error);
    throw error;
  }
};

exports.sendApprovalReversedEmailToRunner = async (
  runnerEmail,
  { firstName, eventTitle, confirmationCode, rejectionReason, reviewNotes, certificateRevoked } = {}
) => {
  try {
    const reasonText = escapeHtml(rejectionReason || 'The entry did not meet the event rules on a second review.');
    const notesText = escapeHtml(reviewNotes || '');

    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: runnerEmail,
      subject: `Approved Result Withdrawn: ${eventTitle}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#1f2937;line-height:1.5;">
          <h2 style="margin:0 0 12px;color:#b45309;">An Approved Result Was Withdrawn</h2>
          <p>Hi ${escapeHtml(firstName || 'Runner')},</p>
          <p>A result for <strong>${escapeHtml(eventTitle || 'your event')}</strong> that had been approved was reviewed again and is no longer approved. It no longer counts toward your total or the leaderboard.</p>
          <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:12px 14px;margin:16px 0;">
            ${confirmationCode ? `<p style="margin:0 0 8px;"><strong>Confirmation Code:</strong> ${escapeHtml(confirmationCode)}</p>` : ''}
            <p style="margin:0 0 8px;"><strong>Reason:</strong> ${reasonText}</p>
            ${notesText ? `<p style="margin:0;"><strong>Reviewer notes:</strong> ${notesText}</p>` : ''}
          </div>
          ${certificateRevoked ? '<p><strong>Your certificate for this entry has been revoked</strong> and will no longer verify.</p>' : ''}
          <p>If you believe this was a mistake, contact the event organizer.</p>
        </div>
      `
    });

    if (error) {
      throw new Error('Failed to send approval reversed email');
    }

    return data;
  } catch (error) {
    logger.error('Email service error:', error);
    throw error;
  }
};

exports.sendResultCorrectedEmailToRunner = async (
  runnerEmail,
  { firstName, eventTitle, confirmationCode, changeLines, reason, certificateRegenerated } = {}
) => {
  try {
    const lines = Array.isArray(changeLines) ? changeLines : [];
    const changesHtml = lines.length
      ? `<ul style="margin:0 0 8px;padding-left:18px;">${lines.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}</ul>`
      : '<p style="margin:0 0 8px;">Some of the values on your entry were updated.</p>';
    const reasonText = escapeHtml(reason || '');

    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: runnerEmail,
      subject: `Result Corrected: ${eventTitle}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#1f2937;line-height:1.5;">
          <h2 style="margin:0 0 12px;color:#1d4ed8;">Your Submitted Entry Was Corrected</h2>
          <p>Hi ${escapeHtml(firstName || 'Runner')},</p>
          <p>An organizer corrected the values on your entry for <strong>${escapeHtml(eventTitle || 'your event')}</strong>.</p>
          <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:12px 14px;margin:16px 0;">
            ${confirmationCode ? `<p style="margin:0 0 8px;"><strong>Confirmation Code:</strong> ${escapeHtml(confirmationCode)}</p>` : ''}
            <p style="margin:0 0 4px;"><strong>What changed:</strong></p>
            ${changesHtml}
            ${reasonText ? `<p style="margin:0;"><strong>Reason given:</strong> ${reasonText}</p>` : ''}
          </div>
          ${certificateRegenerated ? '<p>Your certificate for this entry was regenerated to match the corrected values.</p>' : ''}
          <p>If this correction does not look right, contact the event organizer.</p>
        </div>
      `
    });

    if (error) {
      throw new Error('Failed to send result corrected email');
    }

    return data;
  } catch (error) {
    logger.error('Email service error:', error);
    throw error;
  }
};

exports.sendRegistrationUpdatedByOrganizerEmail = async (
  runnerEmail,
  { firstName, eventTitle, confirmationCode, changeSummary, reason } = {}
) => {
  try {
    const summaryText = escapeHtml(changeSummary || 'Your registration details were updated.');
    const reasonText = escapeHtml(reason || '');

    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: runnerEmail,
      subject: `Registration Updated: ${eventTitle}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#1f2937;line-height:1.5;">
          <h2 style="margin:0 0 12px;color:#1d4ed8;">Your Registration Was Updated</h2>
          <p>Hi ${escapeHtml(firstName || 'Runner')},</p>
          <p>An organizer updated your registration for <strong>${escapeHtml(eventTitle || 'your event')}</strong>.</p>
          <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:12px 14px;margin:16px 0;">
            <p style="margin:0 0 8px;"><strong>Confirmation Code:</strong> ${escapeHtml(confirmationCode || 'N/A')}</p>
            <p style="margin:0 0 8px;"><strong>What changed:</strong> ${summaryText}</p>
            ${reasonText ? `<p style="margin:0;"><strong>Reason given:</strong> ${reasonText}</p>` : ''}
          </div>
          <p>You can review and change your own leaderboard preference any time from your registrations page. If this change was not what you expected, contact the event organizer.</p>
        </div>
      `
    });

    if (error) {
      throw new Error('Failed to send registration updated email');
    }

    return data;
  } catch (error) {
    logger.error('Email service error:', error);
    throw error;
  }
};

exports.sendPaymentRejectedEmailToRunner = async (
  runnerEmail,
  runnerFirstName,
  eventTitle,
  confirmationCode,
  rejectionReason,
  reviewNotes,
  { isGuest = false, paymentUrl = '' } = {}
) => {
  try {
    const nextStep = !isGuest
      ? '<p>Please upload a new payment receipt from your My Registrations page.</p>'
      : (paymentUrl
        ? `<p><a href="${escapeHtml(paymentUrl)}" style="color:#17623f;font-weight:bold;">Upload a new payment receipt</a></p><p>This is a private link to your registration. Do not forward it.</p>`
        : '<p>Open the private link in your registration email to upload a new payment receipt.</p>');
    const reasonText = escapeHtml(rejectionReason || 'Payment receipt did not pass verification.');
    const notesText = escapeHtml(reviewNotes || '');

    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: runnerEmail,
      subject: `Payment Rejected: ${eventTitle}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#1f2937;line-height:1.5;">
          <h2 style="margin:0 0 12px;color:#991b1b;">Payment Receipt Rejected</h2>
          <p>Hi ${escapeHtml(runnerFirstName || 'Runner')},</p>
          <p>Your payment receipt for <strong>${escapeHtml(eventTitle || 'your event')}</strong> was rejected.</p>
          <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:12px 14px;margin:16px 0;">
            <p style="margin:0 0 8px;"><strong>Confirmation Code:</strong> ${escapeHtml(confirmationCode || 'N/A')}</p>
            <p style="margin:0 0 8px;"><strong>Reason:</strong> ${reasonText}</p>
            ${notesText ? `<p style="margin:0;"><strong>Notes:</strong> ${notesText}</p>` : ''}
          </div>
          ${nextStep}
        </div>
      `
    });

    if (error) {
      throw new Error('Failed to send payment rejected email');
    }

    return data;
  } catch (error) {
    logger.error('Email service error:', error);
    throw error;
  }
};

exports.sendResultApprovedEmailToRunner = async (
  runnerEmail,
  runnerFirstName,
  eventTitle,
  confirmationCode,
  elapsedLabel
) => {
  if (!process.env.RESEND_API_KEY) {
    return { skipped: true };
  }
  try {
    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: runnerEmail,
      subject: `Result Approved: ${eventTitle}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#1f2937;line-height:1.5;">
          <h2 style="margin:0 0 12px;color:#166534;">Result Approved</h2>
          <p>Hi ${escapeHtml(runnerFirstName || 'Runner')},</p>
          <p>Your submitted result for <strong>${escapeHtml(eventTitle || 'your event')}</strong> has been approved.</p>
          <div style="background:#f0fdf4;border:1px solid #86efac;border-radius:8px;padding:12px 14px;margin:16px 0;">
            <p style="margin:0 0 8px;"><strong>Confirmation Code:</strong> ${escapeHtml(confirmationCode || 'N/A')}</p>
            <p style="margin:0;"><strong>Official Time:</strong> ${escapeHtml(elapsedLabel || 'N/A')}</p>
          </div>
          <p>Your ranking and results are now reflected on the leaderboard.</p>
        </div>
      `
    });

    if (error) {
      throw new Error('Failed to send result approved email');
    }
    return data;
  } catch (error) {
    logger.error('Email service error:', error);
    throw error;
  }
};

exports.sendResultRejectedEmailToRunner = async (
  runnerEmail,
  runnerFirstName,
  eventTitle,
  confirmationCode,
  rejectionReason,
  reviewNotes
) => {
  if (!process.env.RESEND_API_KEY) {
    return { skipped: true };
  }
  try {
    const reasonText = escapeHtml(rejectionReason || 'Run result evidence did not pass verification.');
    const notesText = escapeHtml(reviewNotes || '');
    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: runnerEmail,
      subject: `Result Rejected: ${eventTitle}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#1f2937;line-height:1.5;">
          <h2 style="margin:0 0 12px;color:#991b1b;">Result Rejected</h2>
          <p>Hi ${escapeHtml(runnerFirstName || 'Runner')},</p>
          <p>Your result for <strong>${escapeHtml(eventTitle || 'your event')}</strong> was rejected.</p>
          <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:12px 14px;margin:16px 0;">
            <p style="margin:0 0 8px;"><strong>Confirmation Code:</strong> ${escapeHtml(confirmationCode || 'N/A')}</p>
            <p style="margin:0 0 8px;"><strong>Reason:</strong> ${reasonText}</p>
            ${notesText ? `<p style="margin:0;"><strong>Notes:</strong> ${notesText}</p>` : ''}
          </div>
          <p>Please upload an updated proof from your My Registrations page and resubmit.</p>
        </div>
      `
    });

    if (error) {
      throw new Error('Failed to send result rejected email');
    }
    return data;
  } catch (error) {
    logger.error('Email service error:', error);
    throw error;
  }
};

exports.sendCertificateIssuedEmailToRunner = async (
  runnerEmail,
  runnerFirstName,
  eventTitle,
  confirmationCode,
  certificateUrl
) => {
  if (!process.env.RESEND_API_KEY) {
    return { skipped: true };
  }
  try {
    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: runnerEmail,
      subject: `Certificate Available: ${eventTitle}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#1f2937;line-height:1.5;">
          <h2 style="margin:0 0 12px;color:#0f172a;">Your Certificate Is Ready</h2>
          <p>Hi ${escapeHtml(runnerFirstName || 'Runner')},</p>
          <p>Your certificate for <strong>${escapeHtml(eventTitle || 'your event')}</strong> is now available.</p>
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px 14px;margin:16px 0;">
            <p style="margin:0 0 8px;"><strong>Confirmation Code:</strong> ${escapeHtml(confirmationCode || 'N/A')}</p>
            <p style="margin:0;"><a href="${escapeHtml(certificateUrl)}">Download Certificate</a></p>
          </div>
          <p>You can also access this from your My Registrations page.</p>
        </div>
      `
    });

    if (error) {
      throw new Error('Failed to send certificate issued email');
    }
    return data;
  } catch (error) {
    logger.error('Email service error:', error);
    throw error;
  }
};

exports.sendBadgeEarnedEmailToRunner = async (
  runnerEmail,
  runnerFirstName,
  badgeName,
  badgeDescription,
  badgeUrl,
  options = {}
) => {
  if (!process.env.RESEND_API_KEY) {
    return { skipped: true };
  }
  try {
    const safeBadgeUrl = escapeHtml(badgeUrl || `${process.env.APP_URL || ''}/runner/profile#badges`);
    const safeBadgeName = escapeHtml(badgeName || 'Achievement Badge');
    const safeBadgeType = formatBadgeEmailLabel(options.badgeType || options.badgeScope || 'Achievement');
    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: runnerEmail,
      subject: `Badge Earned: ${badgeName || 'Achievement Badge'}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:0;color:#1f2937;line-height:1.5;background:#ffffff;">
          <div style="background:#0f766e;padding:24px 28px;color:#ffffff;">
            <p style="margin:0 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:.08em;">HelloRun Achievement</p>
            <h2 style="margin:0;font-size:28px;line-height:1.2;">Badge Earned</h2>
          </div>
          <div style="padding:28px;">
          <p>Hi ${escapeHtml(runnerFirstName || 'Runner')},</p>
            <p>You earned the <strong>${safeBadgeName}</strong> badge on HelloRun.</p>
          ${badgeDescription ? `<p>${escapeHtml(badgeDescription)}</p>` : ''}
            <div style="background:#f0fdfa;border:1px solid #99f6e4;border-radius:8px;padding:16px;margin:18px 0;">
              <p style="margin:0 0 8px;color:#115e59;font-size:13px;">${safeBadgeType}</p>
              <p style="margin:0;"><a href="${safeBadgeUrl}" style="color:#0f766e;font-weight:700;">View verified badge</a></p>
          </div>
            <p>You can also manage featured badges from your runner profile.</p>
            <p style="margin-top:24px;color:#64748b;font-size:13px;">Badge emails are sent only for badge definitions enabled by HelloRun admins.</p>
          </div>
        </div>
      `
    });

    if (error) {
      throw new Error('Failed to send badge earned email');
    }
    return data;
  } catch (error) {
    logger.error('Email service error:', error);
    throw error;
  }
};

function formatBadgeEmailLabel(value) {
  return String(value || 'Achievement')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

exports.sendOrganizerPaymentReminderEmail = async (email, firstName, eventTitle, eventUrl, confirmationCode) => {
  if (!process.env.RESEND_API_KEY) return { skipped: true };
  const name = escapeHtml(firstName || 'Runner');
  const title = escapeHtml(eventTitle || 'your event');
  const code = escapeHtml(confirmationCode || '');
  const { data, error } = await resend.emails.send({
    from: process.env.EMAIL_FROM,
    to: email,
    subject: `Payment reminder — ${eventTitle || 'HelloRun event'}`,
    html: `
      <div style="font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:600px;margin:0 auto;background:#fff;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden">
        <div style="background:linear-gradient(135deg,#f97316 0%,#ea580c 100%);padding:28px 32px">
          <h1 style="color:#fff;margin:0;font-size:22px;font-weight:700">Payment Reminder</h1>
          <p style="color:rgba(255,255,255,0.9);margin:6px 0 0;font-size:14px">${title}</p>
        </div>
        <div style="padding:28px 32px;color:#1e293b">
          <p style="margin:0 0 16px">Hi ${name},</p>
          <p style="margin:0 0 16px">Your registration for <strong>${title}</strong> is confirmed${code ? ` (code: <code style="background:#f1f5f9;padding:2px 6px;border-radius:4px">${code}</code>)` : ''}, but your payment hasn't been received yet.</p>
          <p style="margin:0 0 24px">Please upload your payment receipt to complete your registration:</p>
          <div style="text-align:center;margin-bottom:24px">
            <a href="${process.env.APP_URL || ''}/my-registrations" style="background:#f97316;color:#fff;padding:12px 28px;border-radius:6px;text-decoration:none;font-weight:600;font-size:14px;display:inline-block">Upload Payment Receipt →</a>
          </div>
          <p style="margin:0;color:#64748b;font-size:13px">If you've already submitted your receipt, it may still be under review. You can check the status in <a href="${process.env.APP_URL || ''}/my-registrations" style="color:#f97316">My Registrations</a>.</p>
        </div>
        <div style="background:#f8fafc;padding:16px 32px;text-align:center;color:#94a3b8;font-size:12px;border-top:1px solid #e5e7eb">
          This reminder was sent by the event organiser via HelloRun.
        </div>
      </div>
    `
  });
  if (error) throw new Error(`Payment reminder email failed: ${error.message || 'unknown error'}`);
  return { data };
};

exports.sendWelcomeEmail = async (email, firstName) => {
  if (!process.env.RESEND_API_KEY) return { skipped: true };
  const appUrl = String(process.env.APP_URL || '').replace(/\/$/, '');
  const name = escapeHtml(firstName || 'Runner');
  const { data, error } = await resend.emails.send({
    from: process.env.EMAIL_FROM,
    to: email,
    subject: `Welcome to HelloRun, ${firstName || 'Runner'}!`,
    html: `
      <!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
      <style>
        body{font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;line-height:1.6;color:#1e293b;background:#f8fafc;margin:0;padding:0}
        .email-container{max-width:600px;margin:0 auto;background:#fff}
        .header{background:linear-gradient(135deg,#f97316 0%,#ea580c 100%);padding:40px 20px;text-align:center}
        .header h1{color:#fff;margin:0;font-size:26px;font-weight:700}
        .header p{color:rgba(255,255,255,0.9);margin:8px 0 0;font-size:15px}
        .content{padding:32px 40px}
        .step{display:flex;align-items:flex-start;margin-bottom:24px;gap:16px}
        .step-num{width:36px;height:36px;border-radius:50%;background:#f97316;color:#fff;font-weight:700;font-size:16px;display:flex;align-items:center;justify-content:center;flex-shrink:0;line-height:36px;text-align:center}
        .step-copy strong{display:block;color:#0f172a;margin-bottom:2px}
        .step-copy a{color:#f97316;text-decoration:none}
        .cta-wrap{text-align:center;margin:32px 0 24px}
        .cta-btn{background:#f97316;color:#fff;padding:14px 32px;border-radius:8px;text-decoration:none;font-weight:600;font-size:15px;display:inline-block}
        .footer{background:#f1f5f9;padding:24px 40px;text-align:center;color:#64748b;font-size:13px}
        .footer a{color:#f97316;text-decoration:none}
      </style></head><body>
      <div class="email-container">
        <div class="header">
          <h1>Welcome to HelloRun, ${name}!</h1>
          <p>You're all set. Here's how to get started.</p>
        </div>
        <div class="content">
          <p style="margin:0 0 24px;color:#475569">Hi ${name}, great to have you on HelloRun. Follow these three steps to make the most of the platform:</p>
          <div class="step">
            <div class="step-num">1</div>
            <div class="step-copy">
              <strong><a href="${appUrl}/runner/profile">Complete your profile</a></strong>
              <span style="color:#64748b;font-size:14px">Add your name, emergency contact, and country so your registrations and certificates are accurate.</span>
            </div>
          </div>
          <div class="step">
            <div class="step-num">2</div>
            <div class="step-copy">
              <strong><a href="${appUrl}/events">Browse events</a></strong>
              <span style="color:#64748b;font-size:14px">Find a virtual or in-person run that fits your schedule and distance goal.</span>
            </div>
          </div>
          <div class="step">
            <div class="step-num">3</div>
            <div class="step-copy">
              <strong>Register and run</strong>
              <span style="color:#64748b;font-size:14px">Register for an event, complete your run, submit your result, and earn your certificate and badges.</span>
            </div>
          </div>
          <div class="cta-wrap">
            <a href="${appUrl}/runner/dashboard" class="cta-btn">Go to your dashboard →</a>
          </div>
        </div>
        <div class="footer">
          <p>Need help? <a href="${appUrl}/contact">Contact support</a> &nbsp;•&nbsp; <a href="${appUrl}">HelloRun</a></p>
          <p style="margin:8px 0 0;color:#94a3b8">You received this email because you created an account on HelloRun.</p>
        </div>
      </div>
      </body></html>
    `
  });
  if (error) throw new Error(`Welcome email failed: ${error.message || 'unknown error'}`);
  return { data };
};

exports.sendBasicTestEmail = async (to, subject, message) => {
  if (!process.env.RESEND_API_KEY) {
    return { skipped: true };
  }

  const { data, error } = await resend.emails.send({
    from: process.env.EMAIL_FROM,
    to,
    subject: subject || 'HelloRun test email',
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#1f2937;line-height:1.5;">
        <h2 style="margin:0 0 12px;color:#0f172a;">HelloRun Test Email</h2>
        <p>${escapeHtml(message || 'This is a test email from HelloRun.')}</p>
        <p style="margin-top:20px;color:#64748b;font-size:13px;">This is an admin-triggered test email.</p>
      </div>
    `
  });

  if (error) {
    throw new Error('Failed to send test email');
  }

  return data;
};

exports.sendEventPromotionEmail = async (to, firstName, eventTitle, posterUrl, eventUrl, organiserName, recipientUserId) => {
  const safeTitle = escapeHtml(eventTitle);
  const safeName = escapeHtml(firstName || 'Runner');
  const safeOrganiser = escapeHtml(organiserName || 'an organiser');
  const appUrl = normalizeHttpUrl(process.env.APP_URL, 'https://hellorun.online');
  const safeAppUrl = escapeHtml(appUrl);
  const safeEventUrl = escapeHtml(normalizeHttpUrl(eventUrl, appUrl));
  const normalizedPosterUrl = normalizeHttpUrl(posterUrl, '', appUrl);
  const safePosterUrl = escapeHtml(normalizedPosterUrl);
  const unsubscribeToken = createEmailUnsubscribeToken({
    userId: recipientUserId,
    key: 'event.promotion'
  });
  const unsubscribeUrl = unsubscribeToken
    ? `${appUrl}/unsubscribe?token=${encodeURIComponent(unsubscribeToken)}`
    : `${appUrl}/unsubscribe?key=event.promotion`;
  const safeUnsubscribeUrl = escapeHtml(unsubscribeUrl);
  const safeSubjectTitle = String(eventTitle || 'Event').replace(/[\r\n]+/g, ' ').trim().slice(0, 120);
  const posterBlock = normalizedPosterUrl
    ? `<div style="text-align:center;margin:0 0 30px;">
         <img src="${safePosterUrl}" alt="${safeTitle}" style="max-width:100%;height:auto;border-radius:8px;border:1px solid #e2e8f0;" />
       </div>`
    : '';

  const { data, error } = await resend.emails.send({
    from: process.env.EMAIL_FROM,
    to,
    subject: `Don't miss it: ${safeSubjectTitle} — Register Now`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #1e293b; background-color: #f8fafc; margin: 0; padding: 0; }
          .email-container { max-width: 600px; margin: 0 auto; background-color: #ffffff; }
          .content { padding: 36px 30px; }
          .greeting { font-size: 18px; font-weight: 600; color: #1e293b; margin-bottom: 16px; }
          .event-title { font-size: 22px; font-weight: 700; color: #FA9A4B; margin: 0 0 24px; }
          .message { color: #64748b; margin-bottom: 24px; font-size: 15px; }
          .button-container { text-align: center; margin: 32px 0; }
          .cta-button { display: inline-block; background: linear-gradient(135deg, #FA9A4B 0%, #E0A46A 100%); color: #ffffff !important; text-decoration: none; padding: 16px 48px; border-radius: 8px; font-weight: 700; font-size: 16px; box-shadow: 0 4px 12px rgba(250,154,75,0.35); }
          .footer { background-color: #f8fafc; padding: 28px; text-align: center; border-top: 1px solid #e2e8f0; }
          .footer p { color: #94a3b8; font-size: 13px; margin: 4px 0; }
          .footer a { color: #FA9A4B; text-decoration: none; }
          .unsubscribe { margin-top: 16px; font-size: 12px; color: #cbd5e1; }
        </style>
      </head>
      <body>
        <div class="email-container">
          ${buildBrandedEmailHeader()}
          <div class="content">
            <p class="greeting">Hi ${safeName},</p>
            <h2 class="event-title">${safeTitle}</h2>
            ${posterBlock}
            <p class="message">
              ${safeOrganiser} is inviting you to join an upcoming running event on HelloRun.
              Don't miss your chance to register and be part of this exciting run!
            </p>
            <div class="button-container">
              <a href="${safeEventUrl}" class="cta-button">Register Now</a>
            </div>
            <p class="message" style="font-size:13px;color:#94a3b8;">
              Can't click the button? Copy and paste this link into your browser:<br>
              <a href="${safeEventUrl}" style="color:#FA9A4B;word-break:break-all;">${safeEventUrl}</a>
            </p>
          </div>
          <div class="footer">
            <p><strong>HelloRun</strong></p>
            <p>Your running journey companion</p>
            <p style="margin-top:16px;">
              <a href="${safeAppUrl}">Visit HelloRun</a> &bull;
              <a href="${safeAppUrl}/contact">Support</a>
            </p>
            <p class="unsubscribe">
              This promotional email was sent on behalf of ${safeOrganiser} via HelloRun.<br>
              <a href="${safeUnsubscribeUrl}" style="color:#94a3b8;">Unsubscribe from event promotions</a>
            </p>
          </div>
        </div>
      </body>
      </html>
    `
  });

  if (error) {
    logger.error('Resend email error (event.promotion):', error);
    throw new Error('Failed to send event promotion email');
  }
  return data;
};

function buildEventActivationReminderEmailHtml({
  firstName, eventTitle, actionUrl, actionLabel, scheduleText, isStart
} = {}) {
  const safeName = escapeHtml(firstName || 'Runner');
  const safeTitle = escapeHtml(eventTitle || 'your event');
  const safeActionUrl = escapeHtml(actionUrl || process.env.APP_URL || 'https://hellorun.online');
  const safeActionLabel = escapeHtml(actionLabel || (isStart ? 'View Event Details' : 'Submit Your Run'));
  const safeSchedule = escapeHtml(scheduleText || 'See the event page for the official schedule.');
  const intro = isStart
    ? `Your participation window for <strong>${safeTitle}</strong> is now open. It’s time to get moving!`
    : `There are about 24 hours left to submit your activity for <strong>${safeTitle}</strong>.`;
  const timeLabel = isStart ? 'Starts' : 'Submission deadline';
  const preferenceKey = isStart ? 'event.started_reminder' : 'result.submission_reminder';
  const preferenceUrl = `${String(process.env.APP_URL || 'https://hellorun.online').replace(/\/$/, '')}/unsubscribe?key=${encodeURIComponent(preferenceKey)}`;

  return `
    <!doctype html>
    <html lang="en">
    <head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
    <body style="margin:0;background:#f8fafc;color:#1e293b;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;line-height:1.6;">
      <div style="max-width:600px;margin:0 auto;background:#fff;">
        ${buildBrandedEmailHeader()}
        <main style="padding:36px 30px;">
          <p style="font-size:18px;font-weight:600;margin:0 0 16px;">Hi ${safeName},</p>
          <h1 style="font-size:24px;line-height:1.3;margin:0 0 16px;color:#0f172a;">${isStart ? 'Your event is now open' : 'Don’t forget to submit your run'}</h1>
          <p style="color:#475569;margin:0 0 20px;">${intro}</p>
          <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;padding:16px;margin:0 0 24px;">
            <strong style="display:block;color:#9a3412;">${timeLabel}</strong>
            <span style="color:#7c2d12;">${safeSchedule}</span>
          </div>
          <p style="text-align:center;margin:28px 0;"><a href="${safeActionUrl}" style="display:inline-block;background:#FA9A4B;color:#fff;text-decoration:none;font-weight:700;padding:14px 24px;border-radius:8px;">${safeActionLabel}</a></p>
          <aside aria-label="HelloRun social pages" style="margin-top:32px;padding:20px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;text-align:center;">
            <strong style="display:block;margin-bottom:6px;">Follow HelloRun</strong>
            <p style="color:#64748b;font-size:14px;margin:0 0 10px;">Get announcements and event details from our official social pages.</p>
            <a href="https://instagram.com/hellorunonline" style="color:#c13584;font-weight:600;">Instagram</a>
            <span aria-hidden="true" style="color:#94a3b8;"> &bull; </span>
            <a href="https://facebook.com/hellorunonline" style="color:#1877f2;font-weight:600;">Facebook</a>
          </aside>
          <p style="margin-top:24px;color:#64748b;font-size:13px;">HelloRun’s event page and displayed deadlines remain the authoritative schedule.</p>
          <p style="margin-top:16px;color:#94a3b8;font-size:12px;text-align:center;"><a href="${escapeHtml(preferenceUrl)}" style="color:#64748b;">Turn off this reminder email</a></p>
        </main>
      </div>
    </body>
    </html>`;
}

exports.sendEventActivationReminderEmail = async (to, payload = {}) => {
  const subject = payload.isStart
    ? `${payload.eventTitle || 'Your event'} is now open — let's get moving`
    : `24 hours left to submit your run: ${payload.eventTitle || 'HelloRun event'}`;
  const { data, error } = await resend.emails.send({
    from: process.env.EMAIL_FROM,
    to,
    subject,
    html: buildEventActivationReminderEmailHtml(payload)
  });
  if (error) {
    logger.error('Resend email error (event activation reminder):', error);
    throw new Error('Failed to send event activation reminder email');
  }
  return data;
};

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeHttpUrl(value, fallback = '', base = undefined) {
  try {
    const parsed = new URL(String(value || '').trim(), base);
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.toString() : fallback;
  } catch (_) {
    return fallback;
  }
}

function buildEmailRows(rows) {
  const shown = rows.filter(([, value]) => value);
  return `<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px 14px;margin:16px 0;">${shown
    .map(([label, value], index) => `
        <p style="margin:0${index === shown.length - 1 ? '' : ' 0 6px'};"><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value)}</p>`)
    .join('')}
      </div>`;
}

function buildEmailButton(label, url) {
  const safeUrl = normalizeHttpUrl(url);
  return safeUrl
    ? `<p style="margin:24px 0;"><a href="${escapeHtml(safeUrl)}" style="display:inline-block;background:#c2410c;color:#ffffff;text-decoration:none;font-weight:700;padding:14px 24px;border-radius:8px;">${escapeHtml(label)}</a></p>`
    : '';
}

function buildWaiverSection({ renderedWaiver, waiverVersion }) {
  const safeWaiverHtml = renderedWaiver
    ? renderWaiverTemplate(String(renderedWaiver))
    : '<p>Waiver copy unavailable.</p>';
  return `<div style="margin:20px 0;padding-top:16px;border-top:1px solid #e2e8f0;">
        <h2 style="margin:0 0 8px;color:#0f172a;font-size:16px;">Accepted event waiver</h2>
        <p style="margin:0 0 12px;color:#475569;font-size:13px;">This is the waiver copy accepted with your registration (version ${escapeHtml(waiverVersion || 1)}).</p>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px;font-size:13px;">${safeWaiverHtml}</div>
      </div>`;
}

/** `body` is HTML: every value in it must already be escaped. */
function buildRunnerEmailHtml({ heading, firstName, body }) {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#f8fafc;color:#1f2937;font-family:Arial,sans-serif;line-height:1.5;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;">
    ${buildBrandedEmailHeader()}
    <div style="padding:28px 24px;">
      <h1 style="margin:0 0 12px;color:#0f172a;font-size:22px;line-height:1.3;">${escapeHtml(heading)}</h1>
      <p>Hi ${escapeHtml(firstName || 'Runner')},</p>
      ${body}
      <p style="margin-top:20px;color:#64748b;font-size:13px;">This is an automated email. Please do not reply.</p>
    </div>
  </div>
</body>
</html>`;
}

function buildMerchOfferSection({ items = [], merchUrl, unsubscribeUrl }) {
  const cards = items.map((item) => {
    const imageUrl = normalizeHttpUrl(item.imageUrl);
    return `<div style="border:1px solid #e2e8f0;border-radius:8px;padding:14px;margin:0 0 12px;">
          ${imageUrl ? `<img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(item.name)}" width="240" style="display:block;width:100%;max-width:240px;height:auto;margin:0 0 10px;border-radius:6px;" />` : ''}
          <p style="margin:0 0 4px;"><strong>${escapeHtml(item.name)}</strong>: ${escapeHtml(item.amountText)}</p>
          ${item.includedText ? `<p style="margin:0 0 4px;color:#475569;font-size:14px;">Includes: ${escapeHtml(item.includedText)}</p>` : ''}
          <p style="margin:0;color:#475569;font-size:14px;">${escapeHtml(item.shippingLabel)}.</p>
        </div>`;
  }).join('');
  return `<div style="margin:24px 0;padding-top:16px;border-top:1px solid #e2e8f0;">
        <h2 style="margin:0 0 8px;color:#0f172a;font-size:18px;">Optional merch</h2>
        <p style="margin:0 0 14px;">Your registration is complete without it. Prices include shipping within the Philippines.</p>
        ${cards}
        ${buildEmailButton('Add merch', merchUrl)}
        <p style="margin:0;color:#64748b;font-size:12px;"><a href="${escapeHtml(normalizeHttpUrl(unsubscribeUrl))}" style="color:#64748b;">Stop merch emails</a></p>
      </div>`;
}

function buildMerchOfferEmailHtml({ firstName, eventTitle, offer = {} } = {}) {
  return buildRunnerEmailHtml({
    heading: `Merch for ${eventTitle}`,
    firstName,
    body: `<p>You are registered for <strong>${escapeHtml(eventTitle)}</strong>. If you would like something to go with it, you can add merch to your registration.</p>
      ${buildMerchOfferSection(offer)}`
  });
}

function buildEventRegistrationConfirmationEmailHtml({
  firstName,
  eventTitle,
  confirmationCode,
  participationMode,
  eventStartAt,
  raceDistance,
  waiverVersion,
  renderedWaiver,
  recipientTimeZone,
  recipientTimeZoneConfirmedAt,
  actionUrl,
  offer
} = {}) {
  const confirmedTimeZone = recipientTimeZoneConfirmedAt ? normalizeTimeZone(recipientTimeZone) : '';
  return buildRunnerEmailHtml({
    heading: "You're in!",
    firstName,
    body: `<p>Your registration for <strong>${escapeHtml(eventTitle)}</strong> is confirmed.</p>
      ${buildEmailRows([
        ['Confirmation Code', confirmationCode],
        ['Race Distance', raceDistance || 'N/A'],
        ['Participation Mode', participationMode || 'N/A'],
        ['Event Start', formatCriticalTime(eventStartAt, confirmedTimeZone || BUSINESS_TIME_ZONE) || 'TBA']
      ])}
      ${buildEmailButton('View my registration', actionUrl)}
      ${offer ? buildMerchOfferSection(offer) : ''}
      ${buildWaiverSection({ renderedWaiver, waiverVersion })}`
  });
}

function getPaymentOrderSubject({ kind, eventTitle = 'your event', amountText = '', deadlineText = '', isMerch = false } = {}) {
  if (isMerch && kind === 'closed') return `Your unpaid merch order was closed: ${eventTitle}`;
  if (isMerch && kind === 'instructions') return `Your merch order is saved. Pay ${amountText} to complete it: ${eventTitle}`;
  if (kind === 'reminder') return `Reminder: pay ${deadlineText ? `by ${deadlineText}` : 'to keep your order'} - ${eventTitle}`;
  if (kind === 'closed') return `Your unpaid order was closed: ${eventTitle}`;
  return `Your spot is saved. Pay ${amountText} to complete it: ${eventTitle}`;
}

function buildPaymentOrderEmailHtml(payload = {}) {
  const { kind, firstName, eventTitle, confirmationCode, deadlineText, paymentUrl, registerUrl, isMerch } = payload;
  const title = `<strong>${escapeHtml(eventTitle)}</strong>`;
  const isClosed = kind === 'closed';
  const rows = buildEmailRows([
    ['Order', payload.itemLabel],
    ['Shirt size', payload.shirtSize],
    [isClosed ? 'Order amount' : 'Amount to pay', payload.amountText],
    ['Pay by', isClosed ? '' : deadlineText],
    ['Shipping', isClosed ? '' : payload.shippingText],
    ['Confirmation Code', confirmationCode]
  ]);

  if (isClosed && isMerch) {
    return buildRunnerEmailHtml({
      heading: 'Your unpaid merch order was closed',
      firstName,
      body: `<p>We did not receive a payment receipt for your ${title} merch in time, so that order was closed. <strong>Your registration did not change.</strong></p>
      ${rows}
      <p><strong>Already paid?</strong> Do not pay again. <a href="${escapeHtml(normalizeHttpUrl(paymentUrl))}" style="color:#c2410c;">Upload your receipt</a> and the organizer will check it.</p>
      ${buildEmailButton('Choose merch again', registerUrl)}`
    });
  }

  if (isClosed) {
    return buildRunnerEmailHtml({
      heading: 'Your unpaid order was closed',
      firstName,
      body: `<p>We did not receive a payment receipt for ${title} in time, so your registration and order were closed.</p>
      ${rows}
      <p><strong>Already paid?</strong> Do not pay again. <a href="${escapeHtml(normalizeHttpUrl(paymentUrl))}" style="color:#c2410c;">Upload your receipt</a> and the organizer will check it.</p>
      <p><strong>Still want to join?</strong> Register again at the current price, while registration is open.</p>
      ${buildEmailButton('Register again', registerUrl)}`
    });
  }

  const isReminder = kind === 'reminder';
  const intro = isReminder
    ? `Your ${isMerch ? 'merch ' : ''}order for ${title} is not paid yet.${deadlineText ? ' It closes if we do not get your receipt in time.' : ''}`
    : isMerch
      ? `Your merch order for ${title} is saved. Pay and upload your receipt to complete it. Your registration is already complete.`
      : `Your spot for ${title} is saved. Pay and upload your receipt to complete your registration.`;
  return buildRunnerEmailHtml({
    heading: isReminder ? 'Payment reminder' : isMerch ? 'Your merch order is saved' : 'Your spot is saved',
    firstName,
    body: `<p>${intro}</p>
      ${rows}
      ${buildEmailButton('See how to pay', paymentUrl)}
      <p>Sign in to see the payment details and upload your receipt. The organizer then checks that the money arrived.</p>
      <p><strong>Pay only through your HelloRun payment page.</strong> We never send account numbers or QR codes by email.</p>
      ${isReminder ? '<p>Already uploaded a receipt? You do not need to do anything.</p>' : isMerch ? '' : buildWaiverSection(payload)}`
  });
}

function buildPaymentApprovedEmailHtml(payload = {}) {
  const appUrl = String(process.env.APP_URL || 'https://hellorun.online').replace(/\/+$/, '');
  return buildRunnerEmailHtml({
    heading: 'Payment confirmed',
    firstName: payload.firstName,
    body: `<p>We received your payment for <strong>${escapeHtml(payload.eventTitle)}</strong>. Your ${payload.isMerch ? 'merch order' : 'registration'} is complete.</p>
      ${buildEmailRows([
        ['Order', payload.itemLabel],
        ['Shirt size', payload.shirtSize],
        ['Order amount', payload.amountText],
        ['Shipping', payload.shippingText],
        ['Confirmation Code', payload.confirmationCode]
      ])}
      ${payload.isGuest ? '<p>To see your registration, open the private link in your registration email.</p>' : buildEmailButton('View my registration', `${appUrl}/my-registrations`)}`
  });
}

exports.buildMerchOfferEmailHtml = buildMerchOfferEmailHtml;
exports.getPaymentOrderSubject = getPaymentOrderSubject;
exports.buildPaymentOrderEmailHtml = buildPaymentOrderEmailHtml;
exports.buildPaymentApprovedEmailHtml = buildPaymentApprovedEmailHtml;
exports.buildEventRegistrationConfirmationEmailHtml = buildEventRegistrationConfirmationEmailHtml;
exports.buildEventActivationReminderEmailHtml = buildEventActivationReminderEmailHtml;

exports.sendStravaRemediationEmail = async (email, payload = {}) => {
  const appUrl = String(process.env.APP_URL || 'https://hellorun.online').replace(/\/$/, '');
  const actionPath = typeof payload.actionPath === 'string' && /^\/[A-Za-z0-9/_-]+$/.test(payload.actionPath)
    ? payload.actionPath
    : '/runner/submissions';
  const actionUrl = `${appUrl}${actionPath}`;
  const deadline = payload.recoveryExpiresAt
    ? new Date(payload.recoveryExpiresAt).toLocaleString('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'long', timeStyle: 'short' })
    : 'the deadline shown in HelloRun';
  const { data, error } = await resend.emails.send({
    from: process.env.EMAIL_FROM,
    to: email,
    subject: `Action needed: replace connected activity proof for ${payload.eventTitle || 'your event'}`,
    html: `<!doctype html><html><body style="margin:0;background:#f8fafc;color:#1e293b;font-family:Arial,sans-serif;">${buildBrandedEmailHeader()}<main style="max-width:600px;margin:0 auto;background:#fff;padding:32px;"><h1 style="font-size:22px;">Connected activity record removed</h1><p>Hi ${escapeHtml(payload.firstName || 'Runner')},</p><p>HelloRun deleted a result that was created from connected Strava data so that this data is not disclosed or used outside your private connected-app view.</p><p>If you want the activity reconsidered for <strong>${escapeHtml(payload.eventTitle || 'your event')}</strong>, upload permitted screenshot proof by <strong>${escapeHtml(deadline)}</strong>. The replacement follows the event’s normal evidence and validation rules.</p><p><a href="${escapeHtml(actionUrl)}" style="display:inline-block;background:#f97316;color:#fff;text-decoration:none;padding:12px 18px;border-radius:8px;font-weight:700;">Upload manual proof</a></p><p style="color:#64748b;font-size:13px;">This confirms that the connected-provider payload was removed from HelloRun’s active submission records.</p></main></body></html>`
  });
  if (error) throw error;
  return data;
};

exports.sendStravaDeletionConfirmationEmail = async (email, payload = {}) => {
  const completedAt = payload.completedAt
    ? new Date(payload.completedAt).toLocaleString('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'long', timeStyle: 'short' })
    : 'the time shown in HelloRun';
  const { data, error } = await resend.emails.send({
    from: process.env.EMAIL_FROM,
    to: email,
    subject: 'Your Strava connection data was deleted',
    html: `<!doctype html><html><body style="margin:0;background:#f8fafc;color:#1e293b;font-family:Arial,sans-serif;">${buildBrandedEmailHeader()}<main style="max-width:600px;margin:0 auto;background:#fff;padding:32px;"><h1 style="font-size:22px;">Strava connection deleted</h1><p>Hi ${escapeHtml(payload.firstName || 'Runner')},</p><p>HelloRun deleted your locally held Strava connection credentials and COROS setup confirmation on <strong>${escapeHtml(completedAt)}</strong>.</p><p><strong>Deletion receipt:</strong> ${escapeHtml(payload.receiptId || 'Unavailable')}<br><strong>Remote revocation status:</strong> ${escapeHtml(payload.remoteRevocationStatus || 'not_needed')}</p><p>Your Strava account and any native COROS–Strava connection were not deleted. Connected activities were never retained as HelloRun event evidence.</p><p style="color:#64748b;font-size:13px;">Keep this email as your written deletion confirmation.</p></main></body></html>`
  });
  if (error) throw error;
  return data;
};

// OCR Training Center administrator email (docs/improvement-plan/ocr-platform-aware, Phase 5).
// Counts and an authenticated dashboard link only: never screenshots, OCR text or activity data.
exports.sendOcrAdminNotificationEmail = async ({ to, firstName, subject, heading, paragraphs = [], ctaHref, ctaLabel }) => {
  const body = paragraphs.map((text) => `<p>${escapeHtml(text)}</p>`).join('');
  const cta = ctaHref
    ? `<p style="margin:24px 0;"><a href="${escapeHtml(ctaHref)}" style="background:#c2410c;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:bold;">${escapeHtml(ctaLabel || 'Open the OCR Training Center')}</a></p>`
    : '';
  const { data, error } = await resend.emails.send({
    from: process.env.EMAIL_FROM,
    to,
    subject,
    html: `<!doctype html><html><body style="margin:0;background:#f8fafc;color:#1e293b;font-family:Arial,sans-serif;">${buildBrandedEmailHeader()}<main style="max-width:600px;margin:0 auto;background:#fff;padding:32px;line-height:1.5;"><h1 style="font-size:22px;">${escapeHtml(heading)}</h1><p>Hi ${escapeHtml(firstName || 'Admin')},</p>${body}${cta}<p style="color:#64748b;font-size:13px;">You receive this because you administer HelloRun OCR. Change frequency or mute these emails in the OCR Training Center settings.</p></main></body></html>`
  });
  if (error) throw Object.assign(new Error(error.message || 'Email provider rejected the message.'), { providerError: error });
  return data;
};

exports.sendYearInMotionAnnouncementEmail = async (to, payload = {}) => {
  if (!resend || !process.env.EMAIL_FROM) return { skipped: true };
  const appUrl = String(process.env.APP_URL || 'https://hellorun.online').replace(/\/$/, '');
  const token = createEmailUnsubscribeToken({ userId: payload.recipientUserId, key: 'year_in_motion.announcement', expiresAt: new Date(payload.firstAttemptAt).getTime() + 365 * 24 * 60 * 60 * 1000 });
  if (!token) return { skipped: true };
  const year = Number(payload.year);
  if (!Number.isInteger(year) || year < 2026 || !['preview', 'recap'].includes(payload.period)) throw new Error('Invalid Year in Motion announcement');
  const preview = payload.period === 'preview';
  const title = preview ? `Your ${year} year-to-date preview` : `Your ${year} full-year recap`;
  const message = preview ? 'Explore your approved HelloRun activity so far. Your recap continues to update.' : 'Explore your year in motion. Your recap can update when activity is approved or corrected.';
  const url = `${appUrl}/runner/year-in-motion?year=${year}`;
  const unsubscribe = `${appUrl}/unsubscribe?token=${encodeURIComponent(token)}`;
  const headers = new Headers(resend.headers);
  headers.set('Idempotency-Key', payload.idempotencyKey);
  const { data, error } = await resend.emails.send({
    from: process.env.EMAIL_FROM, to, subject: title,
    html: `<!doctype html><html><body>${buildBrandedEmailHeader()}<main><p>Hi Runner,</p><h1>${escapeHtml(title)}</h1><p>${escapeHtml(message)}</p><p><a href="${escapeHtml(url)}">View Year in Motion</a></p><p><a href="${escapeHtml(unsubscribe)}">Turn off Year in Motion emails</a></p></main></body></html>`
  }, { headers });
  if (error) throw new Error(`Year in Motion email failed: ${error.message || 'provider error'}`);
  return data;
};

function buildEditSuggestionEmailHtml({ heading, firstName, lead, eventTitle, changeLines, noteLabel, note, footer, href, action }) {
  const items = (Array.isArray(changeLines) ? changeLines : []).map((line) => `<li>${escapeHtml(line)}</li>`).join('');
  return `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#1f2937;line-height:1.5;">
      <h2 style="margin:0 0 12px;color:#1d4ed8;">${escapeHtml(heading)}</h2>
      <p>Hi ${escapeHtml(firstName)},</p>
      <p>${escapeHtml(lead)} <strong>${escapeHtml(eventTitle)}</strong>.</p>
      <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:12px 14px;margin:16px 0;">
        <ul style="margin:0 0 8px;padding-left:18px;">${items}</ul>
        ${note ? `<p style="margin:0;"><strong>${escapeHtml(noteLabel)}:</strong> ${escapeHtml(note)}</p>` : ''}
      </div>
      ${footer ? `<p>${escapeHtml(footer)}</p>` : ''}
      <p><a href="${escapeHtml(`${process.env.APP_URL || ''}${href}`)}">${escapeHtml(action)}</a></p>
    </div>
  `;
}

async function sendEditSuggestionMessage(to, subject, html) {
  const { data, error } = await resend.emails.send({ from: process.env.EMAIL_FROM, to, subject, html });
  if (error) throw new Error('Failed to send suggested edit email');
  return data;
}

exports.sendEditSuggestionEmailToRunner = (to, email = {}, { reminder = false } = {}) => sendEditSuggestionMessage(
  to,
  `${reminder ? 'Reminder: check' : 'Check'} a suggested edit: ${email.eventTitle}`,
  buildEditSuggestionEmailHtml({
    ...email,
    heading: reminder ? 'A Suggested Edit Is Still Waiting' : 'A Suggested Edit To Your Entry',
    noteLabel: 'Reviewer note',
    note: email.note,
    footer: `Nothing changes unless you accept it. Please answer by ${email.deadline}.`,
    action: 'Review the suggested edit'
  })
);

exports.sendEditSuggestionResponseEmail = (to, email = {}) => sendEditSuggestionMessage(
  to,
  `${email.heading}: ${email.eventTitle}`,
  buildEditSuggestionEmailHtml({ ...email, noteLabel: "Runner's reason", note: email.reply, action: 'Open the entry' })
);

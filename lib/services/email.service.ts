import nodemailer from "nodemailer";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export class EmailService {
  private static transporter: nodemailer.Transporter | null = null;
  private static transporterSig = "";

  private static getTransporter() {
    const host = process.env.SMTP_HOST || "smtp.mailtrap.io";
    const port = parseInt(process.env.SMTP_PORT || "2525", 10);
    const secure = process.env.SMTP_SECURE === "true";
    const user = process.env.SMTP_USER || "";
    const pass = process.env.SMTP_PASSWORD || "";
    const sig = `${host}:${port}:${secure}:${user}`;

    if (!this.transporter || this.transporterSig !== sig) {
      this.transporter = nodemailer.createTransport({
        pool: true,
        host,
        port,
        secure,
        auth: { user, pass },
      });
      this.transporterSig = sig;
    }

    return this.transporter;
  }

  static async sendEmail(args: { to: string; subject: string; html: string; text?: string }) {
    const transporter = this.getTransporter();
    return transporter.sendMail({
      from: process.env.SMTP_FROM || '"Creatacial" <no-reply@creatacial.com>',
      to: args.to,
      subject: args.subject,
      html: args.html,
      text: args.text,
    });
  }

  static async sendWorkspaceInvite(to: string, workspaceName: string, role: string) {
    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");
    const safeWorkspace = escapeHtml(workspaceName);
    const safeRole = escapeHtml(role);

    return this.sendEmail({
      to,
      subject: `Invitation to join ${workspaceName} on Creatacial`,
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px; background-color: #0f172a; color: #f1f5f9;">
          <h2 style="color: #6366f1; margin-bottom: 16px;">You're Invited!</h2>
          <p style="font-size: 15px; line-height: 1.5; color: #cbd5e1;">Hi there,</p>
          <p style="font-size: 15px; line-height: 1.5; color: #cbd5e1;">You have been invited to join the workspace <strong>${safeWorkspace}</strong> as a <strong>${safeRole}</strong> on Creatacial.</p>
          <div style="margin: 28px 0;">
            <a href="${appUrl}/register?email=${encodeURIComponent(to)}" style="background: linear-gradient(135deg, #6366f1, #4f46e5); color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 600; display: inline-block;">Accept Invitation &amp; Register</a>
          </div>
          <p style="font-size: 12px; color: #64748b; border-top: 1px solid #334155; padding-top: 16px; margin-top: 24px;">If you already have an account, simply sign in to view and switch to the new workspace.</p>
        </div>
      `,
      text: `You have been invited to join ${workspaceName} as a ${role} on Creatacial. Register at ${appUrl}/register?email=${encodeURIComponent(to)}`,
    });
  }
}

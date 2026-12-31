import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnEvent } from '@nestjs/event-emitter';
import * as fs from 'fs';
import * as path from 'path';

import { Resend } from 'resend';
import * as nodemailer from 'nodemailer';

import * as Handlebars from 'handlebars';
import {
  UserWelcomeEmail,
  ForgotPassword,
  PhoneVerificationEmail,
  JobQuotationReceivedEmail,
  JobQuotationAcceptedEmail,
  JobContractStartedEmail,
  JobCompletedEmail,
  OrderConfirmationEmail,
  OrderShippedEmail,
  OrderDeliveredEmail,
  KycApprovedEmail,
  KycRejectedEmail,
  GroupInviteEmail,
  ComplaintFiledEmail,
  LmsRegisteredEmail,
} from 'src/domain/identity/dtos/email.dtos';
import { existsSync } from 'fs';

@Injectable()
export class EmailService {
  private readonly nodeEnv: string;
  private readonly defaultSender: string;
  private readonly smtpUsername: string;
  private readonly resend: Resend;
  private readonly logger: Logger;
  private readonly useResend: boolean;

  constructor(private readonly configService: ConfigService) {
    this.nodeEnv = this.configService.getOrThrow<string>('NODE_ENV');
    this.defaultSender = this.configService.getOrThrow<string>(
      'EMAIL_DEFAULT_SENDER',
    );

    this.logger = new Logger(EmailService.name);
    this.smtpUsername = this.configService.getOrThrow<string>('SMTP_USERNAME');

    // Initialize Resend with the API key if available
    const resendApiKey = this.configService.get<string>('RESEND_API_KEY');
    if (resendApiKey) {
      this.resend = new Resend(resendApiKey);
      this.useResend = true;
      this.logger.log('Resend email provider initialized');
    } else {
      this.resend = null;
      this.useResend = false;
      this.logger.warn(
        'RESEND_API_KEY not configured — falling back to SMTP',
      );
    }
  }

  async sendEmail(
    to: string | { email: string; name?: string }[],
    subject: string,
    text: string,
    html: string,
  ) {
    try {
      // Try Resend first (unless we're in dev/test and it's not configured)
      if (this.useResend) {
        try {
          const recipients = Array.isArray(to)
            ? to.map((t) =>
                typeof t === 'string' ? { email: t } : { email: t.email, name: t.name },
              )
            : [{ email: to }];

          const senderName = this.configService.getOrThrow<string>(
            'EMAIL_DEFAULT_SENDER_NAME',
          );

          // Resend supports sending to one recipient per call for simplicity
          for (const recipient of recipients) {
            await this.resend.emails.send({
              from: `${senderName} <${this.defaultSender}>`,
              to: [recipient.email],
              subject,
              html,
              text,
            });
          }

          this.logger.log(`Email sent via Resend to ${JSON.stringify(recipients.map(r => r.email))}`);
          return; // Success via Resend
        } catch (resendError) {
          this.logger.warn(
            `Resend API failed — falling back to SMTP; error: ${resendError.message}`,
          );
        }
      }

      // Fallback to SMTP (nodemailer)
      const transporter = nodemailer.createTransport({
        host: this.configService.getOrThrow<string>('EMAIL_HOST'),
        port: 587,
        auth: {
          user: this.smtpUsername,
          pass: this.configService.getOrThrow<string>('EMAIL_PASS'),
        },
      });

      await transporter.sendMail({
        from: `"${this.configService.getOrThrow<string>('EMAIL_DEFAULT_SENDER_NAME')}" <${this.defaultSender}>`,
        to,
        subject,
        text,
        html,
      });

      this.logger.log(`Email sent via SMTP to ${JSON.stringify(to)}`);
    } catch (error) {
      this.logger.error(`Email couldn't be sent to ${JSON.stringify(to)} due to ${error}`);
      // Don't throw — email failures shouldn't crash the app
    }
  }

  /**
   * Render a Handlebars template with the given variables.
   * Wraps content in the standard TEG layout.
   */
  private renderTemplate(
    templateName: string,
    variables: Record<string, any>,
  ): { html: string; text: string } {
    const layoutSource = this.resolveTemplatePath('layout.hbs');
    const contentSource = this.resolveTemplatePath(templateName);

    const layoutTemplate = Handlebars.compile(layoutSource);
    const contentTemplate = Handlebars.compile(contentSource);

    const year = new Date().getFullYear().toString();
    const body = contentTemplate({
      ...variables,
      year,
      privacy_url: variables.privacy_url || 'https://www.tradeexpertsgrid.com/privacy',
      terms_url: variables.terms_url || 'https://www.tradeexpertsgrid.com/terms',
      unsubscribe_url: variables.unsubscribe_url || '#',
    });

    const html = layoutTemplate({
      ...variables,
      year,
      subject: variables.subject || 'TradeExpertsGrid',
      preheader: variables.preheader || '',
      body,
      privacy_url: variables.privacy_url || 'https://www.tradeexpertsgrid.com/privacy',
      terms_url: variables.terms_url || 'https://www.tradeexpertsgrid.com/terms',
      unsubscribe_url: variables.unsubscribe_url || '#',
    });

    // Generate a plain-text fallback by stripping tags
    const text = html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();

    return { html, text };
  }

  // ─── Auth Event Handlers ─────────────────────────────────────────────────

  @OnEvent('Send.NewUser')
  async sendNewUserEmail(payload: UserWelcomeEmail) {
    try {
      this.logger.log(`Sending welcome email to ${payload.to}`);
      const variables = {
        name: payload.name,
        otp: payload.otp,
        subject: payload.subject || 'Welcome to TradeExpertsGrid – Verify Your Email',
        preheader: `Welcome, ${payload.name}! Use this code to verify your email.`,
      };
      const { html, text } = this.renderTemplate('welcome-email.hbs', variables);
      await this.sendEmail(payload.to, variables.subject, text, html);
      this.logger.log(`Welcome email sent to ${payload.to}`);
    } catch (error) {
      this.logger.error(`Welcome email error for ${payload.to}: ${error.message}`);
    }
  }

  @OnEvent('Send.ForgotPassword')
  async sendForgotPassword(payload: ForgotPassword) {
    try {
      this.logger.log(`Sending forgot-password email to ${payload.to}`);
      const variables = {
        name: payload.name,
        otp: payload.otp,
        subject: payload.subject || 'Reset Your TradeExpertsGrid Password',
        preheader: `Password reset code for ${payload.name}`,
      };
      const { html, text } = this.renderTemplate('forgot-password.hbs', variables);
      await this.sendEmail(payload.to, variables.subject, text, html);
      this.logger.log(`Forgot-password email sent to ${payload.to}`);
    } catch (error) {
      this.logger.error(`Forgot-password email error for ${payload.to}: ${error.message}`);
    }
  }

  @OnEvent('Send.PhoneVerification')
  async sendPhoneVerification(payload: PhoneVerificationEmail) {
    try {
      this.logger.log(`Sending phone verification email to ${payload.to}`);
      const variables = {
        name: payload.name,
        otp: payload.otp,
        subject: payload.subject || 'Verify Your Phone Number – TradeExpertsGrid',
        preheader: `Phone verification code for ${payload.name}`,
      };
      const { html, text } = this.renderTemplate('phone-verification.hbs', variables);
      await this.sendEmail(payload.to, variables.subject, text, html);
      this.logger.log(`Phone verification email sent to ${payload.to}`);
    } catch (error) {
      this.logger.error(`Phone verification email error for ${payload.to}: ${error.message}`);
    }
  }

  // ─── Job / Quotation Event Handlers ──────────────────────────────────────

  @OnEvent('Send.JobQuotationReceived')
  async sendJobQuotationReceived(payload: JobQuotationReceivedEmail) {
    try {
      this.logger.log(`Sending quotation-received email to ${payload.to}`);
      const variables = {
        ...payload,
        subject: payload.subject || 'New Quotation Received – TradeExpertsGrid',
        preheader: `You've received a quotation for ${payload.jobTitle}`,
      };
      const { html, text } = this.renderTemplate('job-quotation-received.hbs', variables);
      await this.sendEmail(payload.to, variables.subject, text, html);
    } catch (error) {
      this.logger.error(`Job quotation received email error: ${error.message}`);
    }
  }

  @OnEvent('Send.JobQuotationAccepted')
  async sendJobQuotationAccepted(payload: JobQuotationAcceptedEmail) {
    try {
      this.logger.log(`Sending quotation-accepted email to ${payload.to}`);
      const variables = {
        ...payload,
        subject: payload.subject || 'Your Quotation Has Been Accepted!',
        preheader: `Great news! Your quote for ${payload.jobTitle} was accepted.`,
      };
      const { html, text } = this.renderTemplate('job-quotation-accepted.hbs', variables);
      await this.sendEmail(payload.to, variables.subject, text, html);
    } catch (error) {
      this.logger.error(`Job quotation accepted email error: ${error.message}`);
    }
  }

  @OnEvent('Send.JobContractStarted')
  async sendJobContractStarted(payload: JobContractStartedEmail) {
    try {
      this.logger.log(`Sending contract-started email to ${payload.to}`);
      const variables = {
        ...payload,
        subject: payload.subject || 'Job Has Started – TradeExpertsGrid',
        preheader: `Your job "${payload.jobTitle}" is now in progress.`,
      };
      const { html, text } = this.renderTemplate('job-contract-started.hbs', variables);
      await this.sendEmail(payload.to, variables.subject, text, html);
    } catch (error) {
      this.logger.error(`Job contract started email error: ${error.message}`);
    }
  }

  @OnEvent('Send.JobCompleted')
  async sendJobCompleted(payload: JobCompletedEmail) {
    try {
      this.logger.log(`Sending job-completed email to ${payload.to}`);
      const variables = {
        ...payload,
        subject: payload.subject || 'Job Completed – TradeExpertsGrid',
        preheader: `Job "${payload.jobTitle}" has been marked as complete.`,
      };
      const { html, text } = this.renderTemplate('job-completed.hbs', variables);
      await this.sendEmail(payload.to, variables.subject, text, html);
    } catch (error) {
      this.logger.error(`Job completed email error: ${error.message}`);
    }
  }

  // ─── Store Order Event Handlers ──────────────────────────────────────────

  @OnEvent('Send.OrderConfirmation')
  async sendOrderConfirmation(payload: OrderConfirmationEmail) {
    try {
      this.logger.log(`Sending order confirmation email to ${payload.to}`);
      const variables = {
        ...payload,
        subject: payload.subject || `Order Confirmed – ${payload.orderNumber}`,
        preheader: `Your order ${payload.orderNumber} has been confirmed.`,
      };
      const { html, text } = this.renderTemplate('order-confirmation.hbs', variables);
      await this.sendEmail(payload.to, variables.subject, text, html);
    } catch (error) {
      this.logger.error(`Order confirmation email error: ${error.message}`);
    }
  }

  @OnEvent('Send.OrderShipped')
  async sendOrderShipped(payload: OrderShippedEmail) {
    try {
      this.logger.log(`Sending order-shipped email to ${payload.to}`);
      const variables = {
        ...payload,
        subject: payload.subject || `Order Shipped – ${payload.orderNumber}`,
        preheader: `Your order ${payload.orderNumber} is on its way!`,
      };
      const { html, text } = this.renderTemplate('order-shipped.hbs', variables);
      await this.sendEmail(payload.to, variables.subject, text, html);
    } catch (error) {
      this.logger.error(`Order shipped email error: ${error.message}`);
    }
  }

  @OnEvent('Send.OrderDelivered')
  async sendOrderDelivered(payload: OrderDeliveredEmail) {
    try {
      this.logger.log(`Sending order-delivered email to ${payload.to}`);
      const variables = {
        ...payload,
        subject: payload.subject || `Order Delivered – ${payload.orderNumber}`,
        preheader: `Your order ${payload.orderNumber} has been delivered.`,
      };
      const { html, text } = this.renderTemplate('order-delivered.hbs', variables);
      await this.sendEmail(payload.to, variables.subject, text, html);
    } catch (error) {
      this.logger.error(`Order delivered email error: ${error.message}`);
    }
  }

  // ─── KYC Event Handlers ──────────────────────────────────────────────────

  @OnEvent('Send.KycApproved')
  async sendKycApproved(payload: KycApprovedEmail) {
    try {
      this.logger.log(`Sending KYC-approved email to ${payload.to}`);
      const variables = {
        ...payload,
        subject: payload.subject || 'KYC Verification Approved – TradeExpertsGrid',
        preheader: 'Your KYC verification has been approved!',
      };
      const { html, text } = this.renderTemplate('kyc-approved.hbs', variables);
      await this.sendEmail(payload.to, variables.subject, text, html);
    } catch (error) {
      this.logger.error(`KYC approved email error: ${error.message}`);
    }
  }

  @OnEvent('Send.KycRejected')
  async sendKycRejected(payload: KycRejectedEmail) {
    try {
      this.logger.log(`Sending KYC-rejected email to ${payload.to}`);
      const variables = {
        ...payload,
        subject: payload.subject || 'KYC Verification Update – TradeExpertsGrid',
        preheader: 'Your KYC verification requires attention.',
      };
      const { html, text } = this.renderTemplate('kyc-rejected.hbs', variables);
      await this.sendEmail(payload.to, variables.subject, text, html);
    } catch (error) {
      this.logger.error(`KYC rejected email error: ${error.message}`);
    }
  }

  // ─── Community Event Handlers ────────────────────────────────────────────

  @OnEvent('Send.GroupInvite')
  async sendGroupInvite(payload: GroupInviteEmail) {
    try {
      this.logger.log(`Sending group invite email to ${payload.to}`);
      const variables = {
        ...payload,
        subject: payload.subject || `You're Invited to Join ${payload.groupName}`,
        preheader: `Join ${payload.groupName} on TradeExpertsGrid Community.`,
      };
      const { html, text } = this.renderTemplate('group-invite.hbs', variables);
      await this.sendEmail(payload.to, variables.subject, text, html);
    } catch (error) {
      this.logger.error(`Group invite email error: ${error.message}`);
    }
  }

  // ─── Admin Event Handlers ────────────────────────────────────────────────

  @OnEvent('Send.ComplaintFiled')
  async sendComplaintFiled(payload: ComplaintFiledEmail) {
    try {
      this.logger.log(`Sending complaint-filed notification to ${payload.to}`);
      const variables = {
        ...payload,
        subject: payload.subject || 'New Complaint Filed – Action Required',
        preheader: `A new complaint (${payload.category}) requires your review.`,
      };
      const { html, text } = this.renderTemplate('complaint-filed.hbs', variables);
      await this.sendEmail(payload.to, variables.subject, text, html);
    } catch (error) {
      this.logger.error(`Complaint filed email error: ${error.message}`);
    }
  }

  // ─── LMS Event Handlers ──────────────────────────────────────────────────

  @OnEvent('Send.LmsRegistered')
  async sendLmsRegistered(payload: LmsRegisteredEmail) {
    try {
      this.logger.log(`Sending LMS registration email to ${payload.to}`);
      const variables = {
        ...payload,
        subject: payload.subject || 'LMS Registration Complete – TradeExpertsGrid',
        preheader: 'You\'re registered on the TradeExpertsGrid Learning Management System.',
      };
      const { html, text } = this.renderTemplate('lms-registered.hbs', variables);
      await this.sendEmail(payload.to, variables.subject, text, html);
    } catch (error) {
      this.logger.error(`LMS registered email error: ${error.message}`);
    }
  }

  // ─── Template Resolution ─────────────────────────────────────────────────

  resolveTemplatePath(filename: string): string {
    // Try to find template in dist/views
    const distPath = path.join(__dirname, '..', 'views', 'emails', filename);
    if (existsSync(distPath)) {
      return fs.readFileSync(distPath, 'utf-8');
    }

    // Fallback to src/views (for dev mode)
    const srcPath = path.join(process.cwd(), 'views', 'emails', filename);

    return fs.readFileSync(srcPath, 'utf-8');
  }
}

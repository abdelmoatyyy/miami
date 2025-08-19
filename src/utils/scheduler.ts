import cron from "node-cron";
import { NotificationService } from "../modules/notifications/service.js";
import logger from "../config/logger.js";

export class JobScheduler {
  private static jobs: Map<string, cron.ScheduledTask> = new Map();

  static start(): void {
    logger.info("Starting background job scheduler");

    // Event reminders - every hour
    const eventReminderJob = cron.schedule(
      "0 * * * *",
      async () => {
        try {
          logger.info("Running event reminder job");
          await NotificationService.scheduleEventReminders();
        } catch (error) {
          logger.error("Event reminder job failed:", error);
        }
      },
      {
        scheduled: false,
        timezone: "UTC",
      }
    );

    // Check-in reminders - every 30 minutes
    const checkInReminderJob = cron.schedule(
      "*/30 * * * *",
      async () => {
        try {
          logger.info("Running check-in reminder job");
          await NotificationService.createCheckInReminders();
        } catch (error) {
          logger.error("Check-in reminder job failed:", error);
        }
      },
      {
        scheduled: false,
        timezone: "UTC",
      }
    );

    // Cleanup old notifications - daily at 2 AM UTC
    const cleanupJob = cron.schedule(
      "0 2 * * *",
      async () => {
        try {
          logger.info("Running notification cleanup job");
          await NotificationService.cleanupOldNotifications();
        } catch (error) {
          logger.error("Notification cleanup job failed:", error);
        }
      },
      {
        scheduled: false,
        timezone: "UTC",
      }
    );

    // Store jobs for management
    this.jobs.set("eventReminders", eventReminderJob);
    this.jobs.set("checkInReminders", checkInReminderJob);
    this.jobs.set("cleanup", cleanupJob);

    // Start all jobs
    eventReminderJob.start();
    checkInReminderJob.start();
    cleanupJob.start();

    logger.info("Background jobs started successfully");
  }

  static stop(): void {
    logger.info("Stopping background job scheduler");

    this.jobs.forEach((job, name) => {
      job.stop();
      logger.info(`Stopped job: ${name}`);
    });

    this.jobs.clear();
    logger.info("All background jobs stopped");
  }

  static getJobStatus(): Record<string, boolean> {
    const status: Record<string, boolean> = {};

    this.jobs.forEach((job, name) => {
      status[name] = job.running;
    });

    return status;
  }
}

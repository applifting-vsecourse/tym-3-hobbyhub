-- #304, ADR-0045: a group the recipient is a member of published an event.

-- AlterEnum
ALTER TYPE "notification_type" ADD VALUE 'GROUP_EVENT_PUBLISHED';

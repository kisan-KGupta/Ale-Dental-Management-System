import { z } from "zod";

export const noticeStatusSchema = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]);
export type NoticeStatus = z.infer<typeof noticeStatusSchema>;

export const noticeScopeSchema = z.enum(["GLOBAL", "BRANCH"]);
export type NoticeScope = z.infer<typeof noticeScopeSchema>;

export const noticeFormSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters.").max(200),
  content: z.string().trim().min(5, "Content must be at least 5 characters.").max(5000),
  status: noticeStatusSchema.default("DRAFT"),
  isImportant: z.boolean().default(false),
  showAsPopup: z.boolean().default(false),
  scope: noticeScopeSchema.default("GLOBAL"),
  branchId: z.string().trim().optional().nullable(),
  branchName: z.string().trim().optional().nullable(),
  publishedAt: z.string().optional().nullable(),
  expiresAt: z.string().optional().nullable(),
});

export type NoticeFormInput = z.infer<typeof noticeFormSchema>;

export interface NoticeItem {
  id: string;
  title: string;
  content: string;
  status: NoticeStatus;
  isImportant: boolean;
  showAsPopup: boolean;
  scope: NoticeScope;
  branchId?: string | null;
  branchName?: string | null;
  publishedAt: string;
  expiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
  authorId: string;
  authorName: string;
}

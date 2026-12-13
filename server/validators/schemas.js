const { z } = require('zod');

// Plain wording for missing fields
z.config({
  customError: (issue) =>
    issue.code === 'invalid_type' && issue.input === undefined ? `${issue.path?.at(-1) ?? 'body'} is required` : undefined,
});

const register = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
    email: z.string().trim().toLowerCase().email('Enter a valid email'),
    password: z.string().min(6, 'Password must be at least 6 characters').max(72),
    mode: z.enum(['create', 'join']),
    societyName: z.string().trim().min(2, 'Society name must be at least 2 characters').max(80).optional(),
    inviteCode: z.string().trim().min(4).max(12).optional(),
    flat: z.string().trim().min(1).max(20).optional(),
  })
  .superRefine((d, ctx) => {
    if (d.mode === 'create' && !d.societyName) {
      ctx.addIssue({ code: 'custom', path: ['societyName'], message: 'Society name is required' });
    }
    if (d.mode === 'join' && !d.inviteCode) {
      ctx.addIssue({ code: 'custom', path: ['inviteCode'], message: 'Invite code is required' });
    }
    if (d.mode === 'join' && !d.flat) {
      ctx.addIssue({ code: 'custom', path: ['flat'], message: 'Flat number is required' });
    }
  });

const login = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});

// Compare calendar dates in the societies' time zone, whatever zone the server runs in
const todayDate = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: process.env.APP_TIMEZONE || 'Asia/Kolkata' }).format(new Date());

const createRequest = z.object({
  service: z.string().trim().min(2, 'Service must be at least 2 characters').max(80),
  notes: z.string().trim().max(500).optional(),
  preferredDate: z.iso
    .date('Enter a valid date')
    .refine((d) => d >= todayDate(), 'Preferred date cannot be in the past')
    .transform((d) => new Date(d))
    .optional(),
});

const confirmRequest = z.object({
  vendorName: z.string().trim().min(2, 'Vendor name must be at least 2 characters').max(80),
  slabs: z
    .array(
      z.object({
        minParticipants: z.coerce.number().int('Whole numbers only').min(1, 'Each slab must start at 1 flat or more'),
        price: z.coerce.number().positive('Price must be greater than 0'),
      })
    )
    .min(1, 'Add at least one price slab')
    .max(10),
});

const updateStatus = z.object({
  status: z.enum(['completed', 'cancelled']),
});

module.exports = { register, login, createRequest, confirmRequest, updateStatus };

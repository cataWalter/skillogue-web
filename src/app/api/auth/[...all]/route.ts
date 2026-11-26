import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

const jsonError = (message: string, status = 400) => NextResponse.json({ message }, { status });

export async function GET() {
  return jsonError('Not found.', 404);
}

export async function POST() {
  return jsonError('Use Clerk client-side auth. This route is no longer active.', 410);
}

export async function PUT() {
  return jsonError('Use Clerk client-side auth. This route is no longer active.', 410);
}

export async function DELETE() {
  return jsonError('Use Clerk client-side auth. This route is no longer active.', 410);
}

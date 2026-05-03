import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

const jsonError = (message: string, status = 400) => NextResponse.json({ message }, { status });

export async function GET(
  _request: NextRequest,
  _context: { params: Promise<{ all: string[] }> }
) {
  return jsonError('Not found.', 404);
}

export async function POST(
  _request: NextRequest,
  _context: { params: Promise<{ all: string[] }> }
) {
  return jsonError('Use Clerk client-side auth. This route is no longer active.', 410);
}

export async function PUT(
  _request: NextRequest,
  _context: { params: Promise<{ all: string[] }> }
) {
  return jsonError('Use Clerk client-side auth. This route is no longer active.', 410);
}

export async function DELETE(
  _request: NextRequest,
  _context: unknown
) {
  return jsonError('Use Clerk client-side auth. This route is no longer active.', 410);
}

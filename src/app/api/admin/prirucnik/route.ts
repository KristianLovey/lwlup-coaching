import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

/**
 * Trenerski priručnik "Programiranje blokova" (PDF) za Walterov planer.
 * Nije u /public: dobiva ga samo prijavljeni admin ili trener.
 */

const adminClient = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } },
)

export async function GET(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { data: { user }, error } = await adminClient.auth.getUser(token)
  if (error || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { data: profile } = await adminClient.from('lifters').select('role').eq('id', user.id).single()
  if (profile?.role !== 'admin' && profile?.role !== 'trener') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const file = await readFile(path.join(process.cwd(), 'content', 'prirucnik-programiranje-blokova.pdf'))
  return new NextResponse(new Uint8Array(file), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'inline; filename="programiranje-blokova.pdf"',
      'Cache-Control': 'private, max-age=3600',
    },
  })
}

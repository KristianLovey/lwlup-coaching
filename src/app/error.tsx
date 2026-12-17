'use client'
import { useEffect } from 'react'
import ErrorScreen from '@/app/components/site/ErrorScreen'

export default function RouteError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => { console.error('[Route Error]', error) }, [error])
  return <ErrorScreen digest={error.digest} />
}

import '@testing-library/jest-dom'
import { TextEncoder, TextDecoder } from 'util'

// Polyfill for Node environment
global.TextEncoder = TextEncoder
global.TextDecoder = TextDecoder

// Polyfill Request/Response (needed for NextRequest in middleware tests)
const nodefetch = require('node-fetch')
global.Request = nodefetch.Request
global.Response =  nodefetch.Response
global.Headers = nodefetch.Headers
global.fetch = nodefetch.fetch

// Silence Next.js router warnings in tests
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    prefetch: jest.fn(),
    back: jest.fn(),
  }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
  redirect: jest.fn(),
}))


// Mock Next.js headers (used by Supabase server client)
jest.mock('next/headers', () => ({
  cookies: jest.fn(() => ({
    get: jest.fn(),
    set: jest.fn(),
    delete: jest.fn(),
  })),
}))

// Mock NextResponse.json
jest.mock('next/server', () => {
  const actual = jest.requireActual('next/server')
  return {
    ...actual,
    NextResponse: {
      ...actual.NextResponse,
      json: (body, init) =>
        new Response(JSON.stringify(body), {
          ...init,
          headers: {
            'content-type': 'application/json',
            ...(init?.headers ?? {}),
          },
        }),
      redirect: (url, init) =>
        new Response(null, {
          ...init,
          status: init?.status ?? 307,
          headers: { location: url.toString() },
        }),
    },
  }
})
// Polyfill scrollIntoView (not in jsdom)
window.HTMLElement.prototype.scrollIntoView = jest.fn()

// The country Vercel sees behind the visitor's address. Only the country leaves this function, and nothing is stored.
export const GET = (request) => Response.json({ country: request.headers.get('x-vercel-ip-country') }, { headers: { 'cache-control': 'private, no-store' } });

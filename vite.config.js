import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'
import { localApi } from './preview-api.js'

function routes(server) {
  const api = localApi()
  server.middlewares.use((req, res, next) => {
    const url = new URL(req.url, 'http://localhost')
    if (/^\/(bracket|team)\/?$/.test(url.pathname))
      req.url = url.pathname.replace(/\/$/, '') + '.html' + url.search
    if (url.pathname.startsWith('/api/')) return api(req, res, url.pathname)
    next()
  })
}
export default defineConfig({
  plugins: [
    {
      name: 'tournament-pages',
      configureServer: routes,
      configurePreviewServer: routes,
      transformIndexHtml: {
        order: 'pre',
        handler(html, ctx) {
          const home = ctx.filename.endsWith('index.html'),
            bracket = ctx.filename.endsWith('bracket.html')
          const part = (name) => readFileSync('src/' + name + '.html', 'utf8')
          return html
            .replace('<!--head-->', part('head'))
            .replace('<!--header-->', part('header'))
            .replace(
              '<!--event-->',
              home ? 'Football tournament <i>·</i> Hyderabad' : '20 Mar to 4 Apr 2027 <i>·</i> Madhapur',
            )
            .replace(
              '<!--find-->',
              home || bracket
                ? '<a class="find" href="/team">Find my registration<span class="arrow" aria-hidden="true"></span></a>'
                : '<a class="find" href="/">Back to tournament<span class="arrow" aria-hidden="true"></span></a>',
            )
            .replace('<!--opening-->', () => part('opening'))
            .replace('<!--footer-->', part('footer'))
            .replace('<!--credits-->', home ? part('credits') : '')
            .replace(
              '<!--skip-->',
              home
                ? '<a class="skip" href="#register">Skip to registration</a>'
                : '<a class="skip" href="#main">Skip to content</a>',
            )
            .replace(
              '<!--links-->',
              (bracket ? '' : '<a href="/bracket">Bracket</a>') +
                (home
                  ? '<a href="/team">Find my registration</a>'
                  : '<a href="/">Back to tournament</a>'),
            )
            .replace('<!--squad-->', part('squad'))
            .replace(
              '<!--hint-->',
              home
                ? 'Captain and vice-captain are players 1 and 2. Fill in who you have now; you can add the rest later from your registration page.'
                : 'Blank rows are skipped. To change the captain or vice-captain, call the organisers.',
            )
            .replace('<!--contact-->', part('contact'))
        },
      },
    },
  ],
  build: { target: 'es2018', rollupOptions: { input: ['index.html', 'team.html', 'bracket.html'] } },
})

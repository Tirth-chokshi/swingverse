// Local single-player build. No scene pack, external scans, Worker or audio.
import {defineConfig} from 'vite'
import {cpSync} from 'node:fs'
import {resolve} from 'node:path'

const local = file => resolve('scripts/playground', file)
export default defineConfig({
  publicDir:false, envDir:false, appType:'mpa',
  build:{target:'es2022', outDir:'out/playground', chunkSizeWarningLimit:6000},
  resolve:{alias:{
    './load.js':local('local.js'),
    './game/multiplayer.js':local('local.js'),
    './sound.js':local('local.js'),
    '../player/index.js':local('runner.js')
  }},
  define:{
    __PEOPLE__:{}, __CAPTURE__:false, __EDGE__:false, __SITE__:null,
    __PLAY_ORIGIN__:JSON.stringify(''), __RELEASE__:JSON.stringify(''),
    __SIGNUP__:false, __SIGNUP_URL__:JSON.stringify(''), __JELLY__:false
  },
  plugins:[{
    name:'playground',
    transformIndexHtml:{
      order:'pre',
      handler:html=>html.replace('<title>swingverse</title>','<title>Swingverse · Playground</title>')
        .replace(/<link rel="(icon|apple-touch-icon|manifest)"[^>]*>/g,'')
        .replace('</head>','<link rel="icon" href="/share/icon-32.png"></head>')
    },
    writeBundle({dir}){
      cpSync('data/island',dir+'/island',{recursive:true,filter:src=>!src.endsWith('.md')&&!src.endsWith('centreline.json')&&!src.endsWith('zones.json')})
    },
    configurePreviewServer(server){
      // The normal no-database response keeps the course builder and local bests.
      server.middlewares.use((req,res,next)=>{
        if(!/^\/(play|courses|race)\//.test(req.url))return next()
        res.statusCode=204
        res.end()
      })
    }
  }]
})

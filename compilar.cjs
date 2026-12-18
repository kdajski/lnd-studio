const fs=require('node:fs')
const read=name=>fs.readFileSync(__dirname+'/'+name,'utf8')
const worker=read('servidor.js')+'const login = '+JSON.stringify(read('acceso.html'))+';\nconst studio = '+JSON.stringify(read('estudio.html'))+';\n'
fs.writeFileSync(__dirname+'/LND-Worker.js',worker)

'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),out=path.join(root,'dist');
fs.mkdirSync(path.join(out,'data'),{recursive:true});
for(const name of ['index.html','app.js','model.js','styles.css','data/indicators.json'])fs.copyFileSync(path.join(root,name),path.join(out,name));

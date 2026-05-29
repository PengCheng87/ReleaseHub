const http = require('http');
const TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJvcGVuSWQiOiJhZG1pbiIsIm5hbWUiOiLnrqHnkIblkZgiLCJyb2xlIjoiUk9MRV9BRE1JTiIsImlhdCI6MTc4MDA0MTI3NSwiZXhwIjoxNzgwNjQ2MDc1fQ.SPFui8DjsNebp-Yr0oAIk01uDruPQp2GqtRYgyOinwg';
http.get('http://localhost:3000/api/releases', {headers:{'Authorization':'Bearer '+TOKEN}}, (res) => {
  let d='';
  res.on('data',c=>d+=c);
  res.on('end',()=>{
    const j=JSON.parse(d);
    console.log('ok:', j.ok);
    console.log('records count:', j.data?.records?.length);
    if(j.data?.records?.length > 0) {
      console.log('first record:', JSON.stringify(j.data.records[0], null, 2).slice(0, 300));
    } else {
      console.log('full response:', JSON.stringify(j).slice(0, 500));
    }
  });
});

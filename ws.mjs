/* WebSocket مصغّر على http المدمج في Node — مفيش مكتبات.
   handshake (RFC 6455)، وفك وتركيب الفريمات (نص، إغلاق، بنج، بونج، متقطع). */
import crypto from 'crypto';
const GUID='258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

export function attach(server,onConn){
  server.on('upgrade',(req,socket,head)=>{
    const key=req.headers['sec-websocket-key'];
    if(!key||String(req.headers.upgrade||'').toLowerCase()!=='websocket'){socket.destroy();return}
    const accept=crypto.createHash('sha1').update(key+GUID).digest('base64');
    socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+accept+'\r\n\r\n');
    onConn(makeConn(socket,head));
  });
}

function makeConn(socket,head){
  const c={socket,open:true,onmessage:null,onclose:null};
  let buf=Buffer.alloc(0), frags=[], fragOp=0;
  if(head&&head.length)buf=Buffer.concat([buf,head]);
  const bye=()=>{if(!c.open)return;c.open=false;try{c.onclose&&c.onclose()}catch(e){}};
  socket.on('data',d=>{buf=Buffer.concat([buf,d]);read()});
  socket.on('close',bye);socket.on('error',bye);
  c.send=obj=>{if(!c.open)return false;try{socket.write(frame(typeof obj==='string'?obj:JSON.stringify(obj)));return true}catch(e){return false}};
  c.close=()=>{try{socket.destroy()}catch(e){}};
  function read(){
    for(;;){
      if(buf.length<2)return;
      const b0=buf[0],b1=buf[1];
      const fin=(b0&0x80)!==0, op=b0&0x0f, masked=(b1&0x80)!==0;
      let len=b1&0x7f, off=2;
      if(len===126){if(buf.length<4)return;len=buf.readUInt16BE(2);off=4}
      else if(len===127){if(buf.length<10)return;const hi=buf.readUInt32BE(2),lo=buf.readUInt32BE(6);len=hi*4294967296+lo;off=10}
      const need=off+(masked?4:0)+len;
      if(buf.length<need)return;
      let mask=null;if(masked){mask=buf.slice(off,off+4);off+=4}
      let payload=buf.slice(off,off+len);
      if(mask){const out=Buffer.allocUnsafe(len);for(let i=0;i<len;i++)out[i]=payload[i]^mask[i&3];payload=out}
      buf=buf.slice(need);
      if(op===0x8){try{socket.end()}catch(e){};bye();return}
      if(op===0x9){socket.write(Buffer.concat([Buffer.from([0x8a,payload.length]),payload]));continue}
      if(op===0xa)continue;
      if(op===0x1||op===0x2||op===0x0){
        if(op!==0x0)fragOp=op;
        frags.push(payload);
        if(!fin)continue;
        const whole=Buffer.concat(frags);frags=[];
        if(fragOp===0x1){const s=whole.toString('utf8');try{c.onmessage&&c.onmessage(s)}catch(e){console.error('[ws] handler',e)}}
      }
    }
  }
  return c;
}

function frame(str){
  const data=Buffer.from(str,'utf8'),n=data.length;
  let head;
  if(n<126)head=Buffer.from([0x81,n]);
  else if(n<65536){head=Buffer.allocUnsafe(4);head[0]=0x81;head[1]=126;head.writeUInt16BE(n,2)}
  else{head=Buffer.allocUnsafe(10);head[0]=0x81;head[1]=127;head.writeUInt32BE(0,2);head.writeUInt32BE(n,6)}
  return Buffer.concat([head,data]);
}

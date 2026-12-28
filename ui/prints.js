// Original pocket seascapes, drawn on an integer pixel grid.
export const titles=['Sunset Sail','Midnight Beacon','Emerald Cove']
export function paint(canvas,scene) {
  const w=canvas.width=240,h=canvas.height=116
  const c=canvas.getContext('2d')
  let seed=45374+scene*987
  const rnd=n=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return Math.floor(seed*n/4294967296)}
  function rect(color,x,y,b=1,a=1) {
    c.fillStyle=color
    c.fillRect(Math.round(x),Math.round(y),Math.round(b),Math.round(a))
  }
  function disk(color,x,y,r) {
    for(let j=-r;j<=r;j++){
      const dx=Math.round(Math.sqrt(r*r-j*j))
      rect(color,x-dx,y+j,dx*2+1)
    }
  }
  function line(color,x,y,X,Y,b=1) {
    const n=Math.max(Math.abs(X-x),Math.abs(Y-y),1)
    for(let i=0;i<=n;i++) rect(color,x+(X-x)*i/n,y+(Y-y)*i/n,b,b)
  }
  function poly(color,...p){
    for(let y=0;y<h;y++){
      const cut=[]
      for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
        if((p[i+1]>y)!==(p[j+1]>y)) cut.push(p[i]+(p[j]-p[i])*(y-p[i+1])/(p[j+1]-p[i+1]))
      }
      cut.sort((a,b)=>a-b)
      for(let i=1;i<cut.length;i+=2)rect(color,Math.round(cut[i-1]),y,Math.round(cut[i])-Math.round(cut[i-1]))
    }
  }
  function wash(y,Y,...colors) {
    const g=c.createLinearGradient(0,y,0,Y)
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
    rect(g,0,y,w,Y-y)
  }
  const night=scene===1, noon=scene===2
  const H=76, sun=[146,79,152][scene],ink=['#30224c','#151334','#103443'][scene]
  if(night)wash(0,H,'#251b70','#6241b7','#bf75d9','#ffa7b6')
  else if(noon)wash(0,H,'#149acc','#51d5e9','#fff7c3')
  else wash(0,H,'#ec587a','#ff945b','#ffbe61','#fff293')
  if(night){
    for(let i=0;i<125;i++){
      let x=rnd(w),y=rnd(58)
      rect('#ffedf8',x,y)
      if(i%13===0){rect('#ffecff99',x-1,y,3);rect('#ffecff99',x,y-2,1,5)}
    }
    line('#facfff',118,20,132,12)
    line('#ffffff',118,20,121,18)
    const sky=c.getImageData(0,0,w,h)
    disk('#f8cdff28',sun,29,22);disk('#f8cdff24',sun,29,18)
    disk('#fffce2',sun,29,14)
    for(let y=-13;y<=13;y++){
      const b=Math.round(Math.sqrt(169-y*y))
      c.putImageData(sky,0,0,sun+6-b,24+y,2*b+1,1)
    }
  }else if(!noon){
    disk('#ffcb532e',sun,55,33);disk('#ffe9804a',sun,55,25)
    disk('#fffee1',sun,55,18)
  }
  function cloud(x,y,b) {
    const top=night?'#da91ee':noon?'#fffef2':'#ffdda0'
    const low=night?'#6d47b2':noon?'#b2f1f1':'#ff9964'
    const mid=night?'#9760cc':noon?'#dcfaf4':'#ffbc76'
    const parts=Array.from({length:9},(_,i)=>[x+b*i/9,y-rnd(3),b*(i>2&&i<6?0.1:0.043)+rnd(5)])
    for(let i=0;i<3;i++){
      for(const [a,t,s] of parts)for(let j=0;j<s-i*3;j++){
        const dx=Math.round(Math.sqrt(s*s-j*j))
        rect([top,mid,low][i],a-dx-i*3,t-j+i*2,dx*2,2)
      }
    }
    for(let i=0;i<10;i++)rect(mid,x-6+rnd(b),y+3+rnd(5),rnd(22)+1)
  }
  if(noon){cloud(-15,31,75);cloud(24,44,88);cloud(177,33,106);cloud(122,56,58)}
  else if(night){cloud(-15,46,62);cloud(182,45,72);cloud(111,59,44)}
  else {cloud(-22,22,85);cloud(185,26,78);cloud(16,46,62)}
  for(let i=0;i<50;i++){
    let y=rnd(61)+12
    rect(noon?'#ffffff99':night?'#ffaae773':'#ffefd580',rnd(w),y,rnd(28)+2)
  }
  function ridge(y,heights,color,shade,rough=1) {
    let d=0
    for(let x=0;x<w;x++) {
      const i=x/w*(heights.length-1),k=Math.floor(i)
      d=d*0.79+(rnd(3)-1)*rough
      let size=Math.max(0,Math.round(heights[k]+(heights[k+1]-heights[k])*(i-k)+d))
      if(!size)continue
      rect(color,x,y-size,1,size)
      if(shade && size>2)rect(shade,x,y-size,1,rnd(2)+Math.abs(heights[k+1]<heights[k]?1:0)*size*0.24)
    }
  }
  if(noon){
    ridge(H,[14,23,20,28,21,18,4,0,3,9,13,27,29,33,17,10],'#369da5','#6ac9b7')
    ridge(H+2,[25,28,21,15,23,24,8,0,0,0,0,0,0,13,22,22,30,32,34],'#166778','#2fba8d',1.7)
    ridge(H+2,[15,18,10,4,0,0,0,3,5,20,24],'#124e5b','#39a955')
  }else{
    ridge(H,[10,22,25,15,20,14,9,16,6,0,6,9,16,13,18,28,21],night?'#8d56b2':'#eb7961',null)
    ridge(H+1,[18,16,19,15,9,5,2,10,8,3,2,4,10,24,21,16,24],night?'#553d99':'#ab4b65',null)
    ridge(H+2,[20,11,6,3,1,0,0,0,1,4,10,15],night?'#322668':'#70325d')
  }
  wash(H,h,...(noon?['#0082ae','#00c9c6','#55e6cb','#b5f6cb']:night?['#c775ce','#6641bb','#272265']:['#ffab5e','#fb7262','#9c4169','#432758']))
  for(let i=0;i<550;i++){
    const y=rnd(40)
    rect([ink+'66','#fff9ec66','#ffffff66',ink+'38'][rnd(4)],rnd(w),H+y,rnd(4+y/4)+1,rnd(9)?1:2)
  }
  for(let i=0;i<134;i++){
    const y=rnd(40),x=sun+rnd(14+y*1.35)-7-y*.68
    rect((night?'#ffceff':noon?'#fffde5':'#fff48a')+(y<15?'ee':'95'),x,H+y,rnd(12)+1)
  }
  function boat(x,y,size) {
    const f=(a,b)=>[x+a*size,y+b*size]
    function p(color,...points){poly(color,...points.flatMap(([a,b])=>f(a,b)))}
    rect(ink+'77',x-30*size,y+2,60*size)
    for(let i=0;i<32;i++)rect(ink+'80',x+(rnd(40)-25)*size,y+3+rnd(13)*size,rnd(12)*size)
    p(ink,[-29,-8],[8,-6],[32,-10],[21,0],[-21,0])
    p('#812c45',[-24,-6],[28,-9],[20,-4],[-18,-4])
    line('#ffd383',...f(-23,-7),...f(27,-9))
    line(ink,...f(-2,-7),...f(-2,-66),Math.ceil(1.45*size))
    p('#be2841',[-1,-66],[-20,-62],[-1,-59])
    p('#ffeecc',[-1,-65],[-14,-62],[-1,-62])
    p('#fffcda',[-5,-59],[-5,-12],[-32,-13],[-25,-21],[-15,-39])
    p('#ffb56b',[-6,-55],[-6,-14],[-13,-14],[-11,-28])
    p('#fff9d6',[1,-56],[22,-30],[29,-18],[25,-14],[2,-11],[6,-24],[5,-39])
    p('#ffc381',[3,-50],[13,-27],[12,-18],[7,-13],[2,-12],[6,-24])
    p('#f38856',[8,-44],[22,-30],[29,-18],[24,-15],[19,-28])
    line(ink,...f(-30,-12),...f(-4,-12))
    line(ink,...f(0,-10),...f(31,-14))
    for(let i=0;i<4;i++)rect('#ffcd6a',...f(i*7-13,-4),2*size,size)
  }
  function palm(x,y,b,s) {
    for(let j=0;j<b;j++){
      rect(ink,x+s*j*j/b*.35,y-j,4+b/28-j*.06,1)
      if(j%4===0)rect('#85523b',x+s*j*j/b*.35+1,y-j,2)
    }
    const cx=x+s*b*.35,cy=y-b
    for(const [a,q] of [[-41,9],[-21,31],[-34,-13],[24,-13],[41,8],[26,26],[6,-18],[10,33]]){
      for(let i=0;i<1;i+=.025){
        const X=cx+a*i*b/67,Y=cy+(q*i-50*i*(1-i))*b/67
        rect(ink,X,Y,3,3)
        if(i<.9){
          const l=(rnd(6)+4)*(1-i*.45)
          line(i<.3?'#102d35':rnd(3)?'#125045':'#157052',X,Y,X+a*.08,Y+l,2)
        }
      }
    }
  }
  if(night){
    line('#ffddad',179,82,179,89)
    c.globalAlpha=.24
    poly('#ffebae',172,30,50,48,60,61,172,33)
    c.globalAlpha=1
    ridge(93,[-50,-50,-50,-50,-50,-50,-50,-20,9,22,30,30,27,14,20],'#231946','#422562',1.7)
    poly('#fef4d6',166,37,178,37,183,66,161,66)
    poly('#a078ac',174,37,178,37,183,66,174,66)
    rect('#d94e61',165,44,15,6);rect('#a03355',175,44,5,6)
    rect('#d94e61',163,56,18,6);rect('#a03355',175,56,6,6)
    rect(ink,160,36,24,3);rect(ink,164,26,16,11)
    disk('#ffb05230',172,31,16)
    rect('#fff69a',166,28,12,7);rect('#fffde5',167,28,5,7)
    rect(ink,171,28,1,7);rect(ink,176,28,1,7)
    rect(ink,171,15,2,7);rect(ink,162,25,20,2)
    poly('#36183d',162,25,172,18,182,25)
    for(const y of [41,51,62])rect(ink,169,y,3,4)
    for(const x of [135,146,195,201,208,217,227,236]){
      let b=59+rnd(12)
      for(let j=0;j<4;j++)poly(ink,x-6,b+j*3,x,b-13+j*2,x+6,b+j*3)
      rect(ink,x-1,b,3,15)
    }
    boat(48,85,.36)
  }else if(noon){
    boat(129,87,.52)
    ridge(116,[26,20,12,5,0,-2,-2,-2,1,4,6],'#ffdc97','#ffffcb')
    palm(13,100,78,1);palm(37,105,50,1);palm(235,107,71,-1)
  }else{
    boat(86,90,1)
    ridge(86,[24,15,13,0,0,0,0,0,0,-4,-4,0,6,12,25],ink)
    for(let i=0;i<20;i++){
      let t=rnd(41),x=i%2?t:240-t,y=65+t*.41
      for(let j=0;j<4;j++)poly(ink,x-4,y+j*3,x,y-10+j*2,x+4,y+j*3)
    }
  }
  if(!night)for(let i=0;i<6;i++){
    const x=(noon?120:130)+rnd(58),y=9+rnd(23),b=2+rnd(3)
    line(ink,x-b,y-2,x,y);line(ink,x,y,x+b,y-2)
  }
  ridge(116,[18,12,10,6,1,0,-5,-5,-5,0,4,11,15,19],ink,noon?'#16725d':night?'#452969':'#663155',1.5)
  for(let i=0;i<120;i++){
    const a=rnd(52),x=i%2?a:240-a,y=110+a*.18
    line(ink,x,y,x+rnd(13)-6,y-rnd(16)+a*.15,2)
    if(i%3===0)rect(noon?'#ff823c':night?'#b378e5':'#fa8958',x,y-rnd(10)+2,2,2)
  }
}

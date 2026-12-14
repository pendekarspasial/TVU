function pointInPolygon(x,y,px,py){
 let inside=false,n=Math.min(px.length,py.length);
 for(let i=0,j=n-1;i<n;j=i++){
  const xi=px[i],yi=py[i],xj=px[j],yj=py[j];
  const crosses=((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi+1e-30)+xi);
  if(crosses)inside=!inside;
 }
 return inside;
}
const px=[0,10,10,0],py=[0,0,10,10];
if(!pointInPolygon(5,5,px,py))throw new Error('inside point failed');
if(pointInPolygon(15,5,px,py))throw new Error('outside point failed');
if(pointInPolygon(-1,5,px,py))throw new Error('outside point failed');
console.log('polygon tests passed');

// Batch driver for the MIT-licensed summerinsects/mahjong-algorithm (bundled in PyMahjongGB).
#include "tile.h"
#include "fan_calculator.h"
#include <cstdio>
using namespace mahjong;
int main(){int n;while(scanf("%d",&n)==1){calculate_param_t p{};p.hand_tiles.pack_count=n;
 for(int i=0;i<n;i++){int ty,t,h;scanf("%d %d %d",&ty,&t,&h);p.hand_tiles.fixed_packs[i]=make_pack(h?0:1,ty,all_tiles[t]+(ty==1?1:0));}
 int m;scanf("%d",&m);p.hand_tiles.tile_count=m;for(int i=0;i<m;i++){int t;scanf("%d",&t);p.hand_tiles.standing_tiles[i]=all_tiles[t];}
 int w,s,l,k,b,pr,se,fl;scanf("%d %d %d %d %d %d %d %d",&w,&s,&l,&k,&b,&pr,&se,&fl);
 p.win_tile=all_tiles[w];p.win_flag=(s?1:0)|(l?2:0)|(k?4:0)|(b?8:0);p.prevalent_wind=(wind_t)pr;p.seat_wind=(wind_t)se;p.flower_count=fl;
 fan_table_t f{};int r=calculate_fan(&p,&f);printf("%d",r);if(r>0)for(int i=1;i<FAN_TABLE_SIZE;i++)if(f[i])printf(" %s*%d",fan_name[i],f[i]);puts("");}}

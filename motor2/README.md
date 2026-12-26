# Motor novo — three.js WebGPU

Decisão do autor em 26/12/2026: gráficos do motor próprio não satisfazem.
Alvo PC RTX 3060 Ti (Moto G52 fora), assets gratuitos CC0, fatia Kuralis
na folha pequena em favo hexagonal, rio central, mar cercando, única
cidade. Dirigível removido não volta.

Motor atual preservado na raiz até este vencer no print do autor.
País/atlas/cânone/escala 550.000 km² preservados; legado em `../?ilha=grande`.

Comparar frame herói rua de Kuralis 14h:
- novo: `motor2/` (esta pasta)
- atual: `../?entrada=kuralis&hora=14`

Assets CC0 carregados em runtime (licença CC0, sem Megascans/Fab):
- Poly Haven HDRI `kloofendal_48d_partly_cloudy_puresky` 2k
- Poly Haven textura `aerial_grass_rock` diff/normal 2k
- Poly Haven modelo glTF `anthurium_botany_01` 1k

three.js 0.188.0 via CDN jsDelivr, `WebGPURenderer` com fallback WebGL2
automático, AgX, sombras PCF 4096, vegetação instanciada em camadas.

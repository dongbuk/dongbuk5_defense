# AUDIO

## 효과음 (Pixabay, 실제 녹음)
2026-11-26에 내려받았어요. AI로 만든 소리로 표시된 항목은 고르지 않았어요. Pixabay 콘텐츠 라이선스는 게임에 출처 표기 없이 쓸 수 있지만, 기록은 남겨 둬요.

| 파일 | 쓰는 곳 | 제목 | 작성자 | ID | 바이트 |
| --- | --- | --- | --- | --- | --- |
| `audio/beam.mp3` | 별똥이 관통 | Lightning Spell | DRAGON-STUDIO | [386163](https://pixabay.com/sound-effects/386163/) | 35,108 |
| `audio/bossPop.mp3` | 보스 처치 | Poof | freesound_community | [80161](https://pixabay.com/sound-effects/80161/) | 24,480 |
| `audio/click.mp3` | 버튼 누름 | UI click | freesound_community | [43196](https://pixabay.com/sound-effects/43196/) | 11,040 |
| `audio/coin1.mp3` | 코인 줍기 | Coin Pickup | freesound_community | [98269](https://pixabay.com/sound-effects/98269/) | 39,360 |
| `audio/coin2.mp3` | 코인 줍기 | coin_2 | freesound_community | [89099](https://pixabay.com/sound-effects/89099/) | 20,062 |
| `audio/hit1.mp3` | 몬스터 맞음 | Bonk | freesound_community | [99378](https://pixabay.com/sound-effects/99378/) | 37,920 |
| `audio/hit2.mp3` | 몬스터 맞음 | Bonk | freesound_community | [46000](https://pixabay.com/sound-effects/46000/) | 14,880 |
| `audio/ko.mp3` | 친구 도망(히잉) | Baby Squeak Toy 1 | floraphonic | [183911](https://pixabay.com/sound-effects/183911/) | 29,952 |
| `audio/leak.mp3` | 몬스터가 집에 닿음, 보스 소환 | Fail Trumpet 02 | Universfield | [383962](https://pixabay.com/sound-effects/383962/) | 63,744 |
| `audio/lose.mp3` | 의뢰 실패 | Game Over Orchestral Stinger - Cartoon Defeat | Coghezzi | [546515](https://pixabay.com/sound-effects/546515/) | 91,115 |
| `audio/nope.mp3` | 못 놓음 / 흐린 카드 누름 | error_sound | rikk_nextsoft | [221445](https://pixabay.com/sound-effects/221445/) | 34,272 |
| `audio/place1.mp3` | 친구 놓기·철수 | plopp | freesound_community | [84863](https://pixabay.com/sound-effects/84863/) | 10,080 |
| `audio/place2.mp3` | 친구 놓기·철수 | Pop 1 | freesound_community | [35897](https://pixabay.com/sound-effects/35897/) | 15,840 |
| `audio/pop1.mp3` | 몬스터 펑 | Bubble Pop 04 | Universfield | [323580](https://pixabay.com/sound-effects/323580/) | 34,560 |
| `audio/pop2.mp3` | 몬스터 펑 | Bubble Pop 06 | Universfield | [351337](https://pixabay.com/sound-effects/351337/) | 33,792 |
| `audio/pop3.mp3` | 몬스터 펑 | Bubble Pop 02 | Universfield | [293341](https://pixabay.com/sound-effects/293341/) | 29,184 |
| `audio/shoot1.mp3` | 새총·팥앙금 | 086123_Slingshot | freesound_community | [81843](https://pixabay.com/sound-effects/81843/) | 21,120 |
| `audio/shoot2.mp3` | 새총·팥앙금 | Rubber Band | 49053354 | [318238](https://pixabay.com/sound-effects/318238/) | 8,064 |
| `audio/splash1.mp3` | 뜨끈한 국물 | water splash- small | freesound_community | [79923](https://pixabay.com/sound-effects/79923/) | 34,080 |
| `audio/splash2.mp3` | 뜨끈한 국물 | Splash | freesound_community | [6213](https://pixabay.com/sound-effects/6213/) | 27,840 |
| `audio/swing1.mp3` | 막대 휘두르기 | Short Whoosh Swipe Sound Effect | biww | [561941](https://pixabay.com/sound-effects/561941/) | 29,184 |
| `audio/swing2.mp3` | 막대 휘두르기 | Short Simple Whoosh | dbsound | [609448](https://pixabay.com/sound-effects/609448/) | 25,344 |
| `audio/thud.mp3` | 보스 내려찍기 | Big robot footstep 015 | AudioPapkin | [445103](https://pixabay.com/sound-effects/445103/) | 38,400 |
| `audio/wave.mp3` | 웨이브 시작 | Short Whistle | freesound_community | [97350](https://pixabay.com/sound-effects/97350/) | 21,733 |
| `audio/win.mp3` | 의뢰 성공 | Level Passed | Universfield | [143039](https://pixabay.com/sound-effects/143039/) | 66,037 |

합계: 25개, 797,191 바이트. 원본 파일을 그대로 써요(재인코딩 없음).

## 가공 방법
이 컴퓨터에 ffmpeg가 없어서 파일을 다시 인코딩하지 않았어요. 대신 `game.js`의 `FILES` 표에서 재생할 때 처리해요.
- `start`: 앞의 무음을 건너뛰어요 (0.02~0.45초).
- `max`: 긴 꼬리를 잘라요 (0.25~2.5초).
- `t`: 목표 최대 음량(dBFS). 원본 최대 음량(`peak`, 브라우저에서 디코딩해서 잼)과의 차이로 볼륨을 정해요. 볼륨은 1보다 키울 수 없어서, 원본이 작은 소리(click, wave, bossPop, swing2)는 목표보다 조금 작게 나요.
- 반복되는 소리(새총, 휘두르기, 국물, 맞음, 펑, 코인)는 2~3개 중 무작위로 고르고, 재생 속도를 ±7% 흔들어서 똑같이 들리지 않게 해요.
- 같은 소리는 45ms 안에 다시 나지 않고, 동시에 나는 소리는 최대 10개예요. 기본 음량은 50%예요.
- 파일을 못 읽으면 예전 신스 소리로 대신해요.

## 배경음
아직 짧은 신스 멜로디예요. `~/Downloads/mungjakgwi-art-prompts.md`의 Suno 프롬프트로 만든 곡을 받으면 `find_loop.py`로 반복 구간을 찾아서 넣어요.

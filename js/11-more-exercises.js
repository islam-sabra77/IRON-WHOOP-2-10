"use strict";
/* =====================================================================
   THE BIG EXERCISE LIBRARY
   One move to a line, so a move can be added or changed by hand:
   id | name | cue | movement | equipment | level 1 to 3 | joints to watch | flags | muscles (main / helpers; empty = the movement's own) | YouTube video | Arabic name | other names
   flags: M main lift, A may be chosen by automatic plans, u each side, t30 timed (seconds), w needs a weight, b no weight to log.
   A move without A never enters an automatic plan: people and coaches add it themselves.
   Every video was checked to exist and seen to show that move. Loaded before 12-injuries.js, which adds its injury areas to these too.
   ===================================================================== */
const MORE_RAW = `
lowBarSq|Low-bar back squat|Bar across the rear shoulders, lean a little more, sit back and drive the hips up.|squat|bb|2|lb,kn|M||BeM2oyJ0W0E|سكوات خلفي ببار منخفض|powerlifting squat
bbBoxSq|Barbell box squat|Sit back to the box under control, stay tight, stand up hard.|squat|bb|2|lb|MA||hy0nD5YwExI|سكوات على الصندوق بالبار|
pauseSq|Pause back squat|Stop for two full seconds at the bottom, stay tight, then drive up.|squat|bb|2|lb,kn|M||Uy_hTvAfFjs|سكوات خلفي مع توقف|paused squat
pinSq|Pin squat (Anderson squat)|Start from the safety pins at the bottom. Get tight, then stand.|squat|bb|3|lb,kn|M||ZWAWtyN8jpc|سكوات من الدعامات|dead squat
zercherSq|Zercher squat|Bar in the crooks of the elbows, held close to the body. Chest tall, sit down.|squat|bb|3|lb,el|M||uweYIrXKHQw|سكوات زيرشر|
ohSquat|Overhead squat|Wide grip, bar locked out over the mid-foot, sit straight down with a tall chest.|squat|bb|3|sh,lb,wr,kn|M|quads,glutes/delts,upperback,abs|M-hEUFFVflo|سكوات والبار فوق الرأس|
safetySq|Safety-bar squat|Hold the handles, upper back tight, sit between the hips.|squat|bb|2|kn|M||rONNLLK21Sw|سكوات ببار الأمان|SSB squat
bbHack|Barbell hack squat|Bar behind the legs, heels raised a little, chest up, push the floor away.|squat|bb|3|lb,kn|M||3cOixL3fG08|هاك سكوات بالبار|
jeffersonSq|Jefferson squat|Straddle the bar, one hand in front and one behind, stand up tall.|squat|bb|3|lb,hp|||0A5n0L6pQyk|سكوات جيفرسون|jefferson deadlift
bandSq|Banded back squat|Bands pull down harder near the top. Keep speeding up all the way.|squat|bb|3|lb,kn|M||8wdjjMTRaGc|سكوات خلفي مع شريط مطاطي|accommodating resistance
chainSq|Back squat with chains|Chains add weight as you rise. Stay tight and keep driving.|squat|bb|3|lb,kn|M||rA5vAj3EP1s|سكوات خلفي بالسلاسل|
heelSq|Heels-elevated back squat|Heels on small plates, torso tall, knees travel forward.|squat|bb|2|kn,lb|M|quads/glutes|fVjatFEOzCw|سكوات خلفي مع رفع الكعبين|cyclist squat
crossFrontSq|Cross-arm front squat|Arms crossed over the bar, elbows high, sit straight down.|squat|bb|3|lb,kn|M||Cu38kO4Vjlw|سكوات أمامي بذراعين متقاطعتين|
pauseFrontSq|Pause front squat|Elbows high, stop two seconds at the bottom, stand tall.|squat|bb|3|lb,wr,kn|M||-Xgb5_mcHoQ|سكوات أمامي مع توقف|
oneHalfSq|One-and-a-half back squat|Down, half way up, down again, then all the way up. That is one rep.|squat|bb|3|lb,kn|M||RYMCCnsIX0U|سكوات مرة ونصف|1.5 rep squat
bbSplitSq|Barbell split squat|Bar on the upper back, both feet stay put, straight down and up.|lunge|bb|2|kn|uM||-2b_tEcBEcM|سكوات منقسم بالبار|static lunge
bbBulgarian|Barbell Bulgarian split squat|Back foot on a bench, front heel heavy, drop straight down.|lunge|bb|3|kn,hp|uM||iJYP81ovWb8|سكوات بلغاري بالبار|rear-foot elevated split squat
bbRevLunge|Barbell reverse lunge|Step back softly, front heel heavy, stand up tall.|lunge|bb|2|kn|uM||wCU6Rdkr2Fo|اندفاع خلفي بالبار|
bbFwdLunge|Barbell forward lunge|Step out, drop straight down, push back to the start.|lunge|bb|2|kn|u||-fiLMdRAEss|اندفاع أمامي بالبار|
bbWalkLunge|Barbell walking lunge|Long steps, torso tall, back knee just above the floor.|lunge|bb|2|kn|uM||La8YR6wCsEE|اندفاع مع المشي بالبار|
frontRackLunge|Front-rack barbell lunge|Bar on the front of the shoulders, elbows high, step back and down.|lunge|bb|3|kn,wr|u||Ft70buTwFgY|اندفاع والبار أمام الكتفين|
ohLunge|Overhead barbell lunge|Bar locked out overhead, ribs down, step and drop straight down.|lunge|bb|3|sh,kn|u|quads,glutes/delts,abs|zuGuf8cKE5g|اندفاع والبار فوق الرأس|
zercherLunge|Zercher lunge|Bar in the elbow crooks, chest tall, step back into the lunge.|lunge|bb|3|kn,el|u||3AYHoeG1T2c|اندفاع زيرشر|
bbLatLunge|Barbell lateral lunge|Step wide, sit back into that hip, other leg long.|lunge|bb|3|kn,gr|u|adductors,glutes,quads/hams|RUJxeKeEXBU|اندفاع جانبي بالبار|side lunge
bbStepUp|Barbell step-up|Whole foot on the box, stand up without pushing off the back leg.|lunge|bb|2|kn|u||oHUJbAlLSu4|صعود الصندوق بالبار|
ffeSplit|Front-foot elevated split squat|Front foot on a low plate or step, sink deep, knee forward.|lunge|db|2|kn|uA||cR6osuMgfTY|سكوات منقسم مع رفع القدم الأمامية|FFESS
deficitDL|Deficit deadlift|Stand on a low plate. Same setup, longer pull, flat back.|hinge|bb|3|lb|M||0BVNwgwCAVI|رفعة مميتة من ارتفاع|
pauseDL|Pause deadlift|Stop two seconds just below the knee, back flat, then finish.|hinge|bb|3|lb|M||BWbkm8SRn9k|رفعة مميتة مع توقف|
blockPull|Block pull deadlift|Plates on low blocks, brace, push the floor away.|hinge|bb|2|lb|M||1nk-HxmrFIs|رفعة مميتة من على المكعبات|
stiffDL|Stiff-leg deadlift|Legs nearly straight, bar reaches the floor, feel the hamstrings.|hinge|bb|2|lb|M||rtkE9H2i63I|رفعة مميتة بساقين شبه مستقيمتين|straight-leg deadlift SLDL
snatchDL|Snatch-grip deadlift|Very wide grip, lats tight, chest up, stand tall.|hinge|bb|3|lb|M|hams,glutes,upperback/traps,lats,forearms|BWPuQ4bFMh8|رفعة مميتة بقبضة واسعة|
snatchRDL|Snatch-grip Romanian deadlift|Wide grip, hips back, bar close, long spine.|hinge|bb|3|lb|M|hams,glutes,upperback/traps,lats|UTWUTvPUPjA|رفعة رومانية بقبضة واسعة|
bStanceRDL|B-stance barbell Romanian deadlift|Most weight on the front foot, back toes only for balance, hips back.|hinge|bb|2|lb|u||d2E_lx8VFQE|رفعة رومانية بوقفة متدرجة|staggered stance kickstand RDL
slBbRDL|Single-leg barbell Romanian deadlift|Hips square, back leg long, bar close to the standing leg.|hinge|bb|3|lb|u||25VoqYEUC0Y|رفعة رومانية بساق واحدة بالبار|
bandDL|Banded deadlift|Bands over the bar pull harder at the top. Squeeze through the lockout.|hinge|bb|3|lb|M||tULmS5Jkucw|رفعة مميتة مع شريط مطاطي|
seatedGM|Seated good morning|Sit tall on a bench, hinge forward with a long spine, sit up.|hinge|bb|3|lb||lowerback,glutes/hams|Ab98JWpaQJ8|تحية الصباح جلوسًا بالبار|
sumoRDL|Sumo-stance Romanian deadlift|Wide stance, toes out, hips back, bar skims the thighs.|hinge|bb|2|lb,hp|M|hams,glutes,adductors/lowerback|L0sXo0G_Jq4|رفعة رومانية بوقفة واسعة|
deficitRDL|Deficit Romanian deadlift|Stand on a plate so the bar can travel lower. Stop when the back wants to round.|hinge|bb|3|lb|M||KB6MjwasWVw|رفعة رومانية من ارتفاع|
zercherDL|Zercher deadlift|Hinge deep, scoop the bar in the elbow crooks, stand up tall.|hinge|bb|3|lb,el|||g1Fh6CpbLy4|رفعة مميتة زيرشر|
axleDL|Axle bar deadlift|Thick bar, crush the grip, flat back, push the floor away.|hinge|bb|3|lb|M|hams,glutes,lowerback,forearms/traps|hDFemg9EZxA|رفعة مميتة بالبار السميك|fat bar grip
jeffCurl|Jefferson curl (light)|Very light. Round down one bone at a time, then roll back up.|hinge|bb|3|lb||lowerback,hams/upperback|1dGnvWcwnR8|انحناء جيفرسون الخفيف|
trapLowDL|Trap-bar deadlift (low handles)|Low handles, chest up, push the floor away, stand tall.|hinge|trap|2|lb|M|glutes,quads,hams/lowerback,traps,forearms|s4xXdHMMbPA|رفعة مميتة بالتراب بار، مقابض منخفضة|hex bar
trapRDL|Trap-bar Romanian deadlift|Hips back, handles by your sides, stop at a hamstring stretch.|hinge|trap|2|lb|M||HnvwbZ2BC4k|رفعة رومانية بالتراب بار|hex bar
trapSplit|Trap-bar split squat|Stand inside the bar in a split stance, drop straight down.|lunge|trap|2|kn|u||TpVrIMTO-iw|سكوات منقسم بالتراب بار|hex bar
trapJump|Trap-bar jump|Light bar, quick dip, jump tall, land soft.|power|trap|3|kn,an,lb|||qQwvRCIp-fw|قفز بالتراب بار|hex bar jump
trapCarry|Trap-bar carry|Stand tall, shoulders down, short quick steps.|carry|trap|2||t40||TqkU0Zw2vfE|حمل التراب بار مع المشي|hex bar farmer walk
trapShrug|Trap-bar shrug|Arms long, shoulders straight up, pause, lower.|shrug|trap|1||A||B4akq_Jmstw|هز الكتفين بالتراب بار|hex bar
trapRow|Trap-bar row|Hinge over, neutral grip, pull the handles to the hips.|hpull|trap|2|lb|M||jIO6oO1y2cs|تجديف بالتراب بار|hex bar
trapPress|Trap-bar overhead press|Press from the rack with a neutral grip, ribs down.|vpush|trap|3|sh|||kn2b49UmePo|ضغط الكتف بالتراب بار|hex bar
bbBridge|Barbell glute bridge|Shoulders on the floor, bar on the hips, squeeze at the top.|glute|bb|1||MA||5bFJkMWCRS4|جسر الأرداف بالبار|
bHipThrust|B-stance hip thrust|One heel does the work, the other foot helps with balance.|glute|bb|2||u||jPTI_eALsWA|دفع الورك بوقفة متدرجة|kickstand
slBbThrust|Single-leg barbell hip thrust|Hips level, one heel drives, pause at the top.|glute|bb|3||u||__vg3-zy0xc|دفع الورك بساق واحدة بالبار|
bandThrust|Banded barbell hip thrust|Band above the knees, push out as the hips lock.|glute|bb|2||M||f-NAO-12jLg|دفع الورك بالبار مع شريط مطاطي|
americanDL|American deadlift|Hinge like a Romanian deadlift, tuck the pelvis as you finish.|hinge|bb|2|lb||glutes,hams/lowerback|V2lA9SmgzLo|رفعة مميتة أمريكية|
pauseBench|Pause bench press|Stop on the chest for a full second, stay tight, press.|hpush|bb|2|sh|M||YHtd4XKsd7I|ضغط الصدر بالبار مع توقف|
wideBench|Wide-grip bench press|Hands a palm wider than normal, touch the lower chest.|hpush|bb|2|sh|M|chest/delts,triceps|l6Zl9k0zhms|ضغط الصدر بقبضة واسعة|
revBench|Reverse-grip bench press|Palms toward you, elbows tucked, press up. Use a spotter.|hpush|bb|3|sh,wr|M|chest,triceps/delts|MOC06_zxyEc|ضغط الصدر بقبضة معكوسة|
larsen|Larsen press|Legs straight and off the floor. Shoulder blades pinned, press evenly.|hpush|bb|3|sh|M||U-G_Rg6F5AM|ضغط لارسن|feet up bench press
spoto|Spoto press|Stop an inch above the chest, hold still, press.|hpush|bb|3|sh|M||oAfKqlrTCAA|ضغط سبوتو|
pinPress|Pin press|Start from the pins at chest height. Press from a dead stop.|hpush|bb|3|sh|M||c05g9-G_kXk|ضغط الصدر من الدعامات|dead bench
boardPress|Board press|Lower to the board, pause, drive up through the triceps.|hpush|bb|3|sh|M|triceps,chest/delts|-KwcbJ7zX0g|ضغط الصدر على اللوح|
bbFloorPress|Barbell floor press|Upper arms touch the floor, pause, press up.|hpush|bb|2||M|chest,triceps/delts|T2gXB8DvTvY|ضغط الصدر من الأرض بالبار|
bandBench|Banded bench press|Bands pull harder near the top. Press fast all the way.|hpush|bb|3|sh|M||EXjPRJJORFE|ضغط الصدر بالبار مع شريط مطاطي|
chainBench|Bench press with chains|Chains lift off the floor as you press. Keep pushing.|hpush|bb|3|sh|M||GbMJT0NwiLY|ضغط الصدر بالسلاسل|
cgIncline|Close-grip incline bench press|Low incline, shoulder-width grip, elbows tucked.|hpush|bb|2|sh|M|chest,triceps/delts|0_Xy7U9YZ7A|ضغط علوي بقبضة ضيقة|
guillotine|Guillotine press (light)|Light bar to the upper chest, elbows wide. Always use safeties.|hpush|bb|3|sh|||n4AirKMNOZ4|ضغط الصدر العلوي الواسع (خفيف)|neck press
bbPullover|Barbell pullover|Arms slightly bent, lower behind the head, pull back over the chest.|vpull|bb|2|sh||lats,chest/triceps|-kbUzaP8nSk|بول أوفر بالبار|
seatedOHP|Seated barbell overhead press|Back supported, bar to the chin, press straight up.|vpush|bb|2|sh|M||OU8wnBLcagI|ضغط الكتف بالبار جلوسًا|military press
pushPress|Push press|Short dip, drive with the legs, finish the press overhead.|vpush|bb|2|sh,lb|M|delts,triceps/quads,glutes|ha-VpsTXNjU|ضغط الكتف بدفع الساقين|
btnPress|Behind-the-neck press|Only with good shoulder range. Bar to ear level, press up.|vpush|bb|3|sh|||gP7OfTsuACk|ضغط الكتف خلف الرقبة|
zPress|Z press|Sit on the floor, legs long, press with a tall spine.|vpush|bb|3|sh,lb|M|delts,triceps/abs,upperback|RRLqyQskWCI|ضغط زد من الأرض|seated on floor
bradford|Bradford press|Just clear the head, move the bar front to back, keep it light.|vpush|bb|3|sh|||KCw9amy9vxA|ضغط برادفورد|
pinOHP|Pin overhead press|Bar starts on pins at forehead height. Brace, then press.|vpush|bb|3|sh|M||iLVe1bLq6Z8|ضغط الكتف من الدعامات|
snatchPress|Snatch-grip behind-the-neck press|Wide grip, bar on the upper back, press straight up.|vpush|bb|3|sh|||dkrUGT7VRF0|ضغط خلف الرقبة بقبضة واسعة|klokov press
bbFrontRaise|Barbell front raise|Arms long, lift to shoulder height, no swinging.|lat|bb|1|sh||delts/traps|PqAUOn-RmFA|رفع أمامي بالبار|
bbUpright|Barbell upright row|Hands shoulder-width, elbows lead, stop at chest height.|lat|bb|2|sh||delts,traps/biceps|X5FLPWpDf3w|سحب عمودي بالبار|
yatesRow|Underhand barbell row (Yates row)|Palms up, slight lean, pull to the belt.|hpull|bb|2|lb|M|lats,upperback/biceps,reardelts|ElNQUyDoxkM|تجديف ييتس بقبضة معكوسة|reverse grip
bbSealRow|Barbell seal row|Lie face down on a high bench, pull the bar to it.|hpull|bb|2||M||CfuyUmV3buI|تجديف بالبار منبطحًا على البنش|bench pull
bbCsRow|Chest-supported barbell row|Chest on an incline bench, row without moving the back.|hpull|bb|2||M||Nl4wbLCI-eQ|تجديف بالبار مع دعم الصدر|incline row
bbRearRow|Barbell rear-delt row|Wide grip, pull high to the chest, elbows out.|rear|bb|2|lb||reardelts,upperback/biceps|fci8JMz9wR0|تجديف الكتف الخلفي بالبار|wide-grip row
saBbRow|Single-arm barbell row|Grip the middle of the bar, keep it level, pull to the hip.|hpull|bb|3|lb|u||dGZknYuLChQ|تجديف بالبار بذراع واحدة|
bbHighPull|Barbell high pull|Snap the hips, shrug, lead with high elbows.|power|bb|3|sh,lb||traps,glutes,hams/delts,upperback|17Cduxih2kY|سحب عالي بالبار|
behindShrug|Behind-the-back barbell shrug|Bar behind the thighs, chest proud, lift and pause.|shrug|bb|2|||traps/forearms|93adkLlUotA|هز الكتفين والبار خلف الظهر|
snatchShrug|Snatch-grip shrug|Wide grip, lift the shoulders up and slightly back.|shrug|bb|2|||traps,upperback/forearms|TOfpapB5wF8|هز الكتفين بقبضة واسعة|
ohShrug|Overhead shrug|Bar locked out overhead, push it a little higher with the shoulders.|shrug|bb|3|sh||traps/delts,upperback|PenUB4RjC74|هز الكتفين والبار فوق الرأس|
cgCurl|Close-grip barbell curl|Hands inside the shoulders, elbows still, curl up.|bi|bb|1|el,wr|||p7l80fjftwU|ثني البايسبس بقبضة ضيقة|
wideCurl|Wide-grip barbell curl|Hands wider than the shoulders, no swing.|bi|bb|1|el,wr|||EmV4tFGPGaU|ثني البايسبس بقبضة واسعة|
dragCurl|Drag curl|Drag the bar up the body, elbows move back.|bi|bb|2|el|||6yMZ3O5Yf_I|ثني البايسبس بالسحب على الجسم|
bbPreacher|Barbell preacher curl|Armpits on the pad, stop just short of straight, curl up.|bi|bb|2|el|||xjqBJexFDcw|ثني البايسبس على بنش لاري بالبار|scott curl
curl21|Curl 21s|Seven half reps low, seven high, seven full.|bi|bb|2|el|||FECtCRTMtP8|تمرين البايسبس 21|twenty ones
strictCurl|Strict curl against a wall|Back and hips stay on the wall, curl without help.|bi|bb|2|el|||iDFpA1VtIXg|ثني البايسبس والظهر على الجدار|
revBbCurl|Reverse barbell curl|Palms down, wrists straight, curl to the chest.|bi|bb|1|wr||forearms,biceps/|2MnC2_WJKkA|ثني البايسبس بقبضة معكوسة بالبار|
jmPress|JM press|Half press, half extension. Bar drops toward the chin, elbows forward.|tri|bb|3|el,sh|||T6hKsaGd0bU|ضغط جي إم|
bbSkull|Barbell skull crusher|Elbows up, lower to the hairline, extend.|tri|bb|2|el,wr|||LeZRSFyJBSE|تمديد الترايسبس مستلقيًا بالبار|lying triceps extension
bbOHExt|Barbell overhead triceps extension|Elbows by the ears, lower behind the head, extend.|tri|bb|2|el,sh|||w4NSd3kug5Q|تمديد الترايسبس فوق الرأس بالبار|french press
bbWristCurl|Barbell wrist curl|Forearms on a bench, palms up, curl the wrists.|fore|bb|1|wr|||y9Gz0trv4NA|ثني الرسغ بالبار|
bbRevWrist|Barbell reverse wrist curl|Forearms on a bench, palms down, lift the knuckles.|fore|bb|1|wr|||7cMdX-4LZe8|ثني الرسغ المعكوس بالبار|wrist extension
behindWrist|Behind-the-back wrist curl|Bar behind you, let it roll to the fingers, curl it up.|fore|bb|1||||vqWjwsfTjKA|ثني الرسغ والبار خلف الظهر|
ezPreacher|EZ-bar preacher curl|Upper arms flat on the pad, curl without lifting them.|bi|ez|1|el|A||6EtdtncBHR0|ثني البايسبس على بنش لاري ببار الزجزاج|scott curl
ezClose|Close-grip EZ-bar curl|Inner handles, elbows pinned, curl up.|bi|ez|1|el|||VCeb3u_A8rU|ثني البايسبس بقبضة ضيقة ببار الزجزاج|
ezSpider|EZ-bar spider curl|Chest on an incline bench, arms hang, curl up.|bi|ez|2|el|||Ucl07fBC2Bw|ثني البايسبس العنكبوتي ببار الزجزاج|
ezOHExt|EZ-bar overhead triceps extension|Sit tall, elbows by the ears, lower behind the head, extend.|tri|ez|2|el,sh|||BWq78oB-oEg|تمديد الترايسبس فوق الرأس ببار الزجزاج|french press
ezInclineSkull|Incline skull crusher|Low incline, lower behind the head, extend.|tri|ez|2|el|||gUOBvp0oWV8|تمديد الترايسبس على بنش مائل|
ezDeclineSkull|Decline skull crusher|Feet locked, elbows up, lower to the forehead, extend.|tri|ez|2|el|||Ww0o5xmSogE|تمديد الترايسبس على بنش منحدر|
ezRevPreacher|Reverse preacher curl|Palms down on the pad, curl up without bending the wrists.|bi|ez|2|wr||forearms,biceps/|eZHycb509Tk|ثني بقبضة معكوسة على بنش لاري|
ezUpright|EZ-bar upright row|Angled grip, elbows lead, stop at chest height.|lat|ez|2|sh||delts,traps/|gH_SOQE4urM|سحب عمودي ببار الزجزاج|
ezPullover|EZ-bar pullover|Arms slightly bent, lower behind the head, pull back.|vpull|ez|2|sh||lats,chest/triceps|6HPEDab_aAo|بول أوفر ببار الزجزاج|
ezFrontRaise|EZ-bar front raise|Raise to shoulder height, ribs down.|lat|ez|1|sh||delts/|MNho_Zw3mFc|رفع أمامي ببار الزجزاج|
bbCalf|Standing barbell calf raise|Balls of the feet on a plate, rise tall, full range.|calf|bb|2||||0x-5gTONAWQ|رفع السمانة وقوفًا بالبار|
bbSeatCalf|Seated barbell calf raise|Bar on the thighs with a pad, full range.|calf|bb|1||||sS37zG39KhA|رفع السمانة جلوسًا بالبار|soleus
bbRollout|Barbell rollout|From the knees, roll the bar out with a flat back, pull it in.|coreAE|bb|3|lb,sh|||q0xzPH8_8_k|دحرجة البار للبطن|ab rollout
bbSideBend|Barbell side bend|Bar on the upper back, bend to one side, stand tall.|coreLat|bb|2|lb|u||V5ytVkTSMU0|ميل جانبي بالبار|
bbTwist|Barbell windshield wipers|Bar pressed over the chest, straight legs sweep side to side.|coreAR|bb|3|lb,sh|||BtxvjjWzb84|مساحات الزجاج مع البار|floor wiper
powerClean|Power clean|Push the floor, snap the hips, catch on the shoulders above a half squat.|power|bb|3|lb,sh,wr,kn||glutes,hams,quads,traps/upperback,calves,delts|vI7Akim4dKM|باور كلين|olympic weightlifting
squatClean|Clean (full squat)|Pull tall, drop under fast, catch in a front squat, stand.|power|bb|3|lb,sh,wr,kn||glutes,hams,quads,traps/upperback,calves|IRjfBWlrnEE|كلين كامل|olympic weightlifting squat clean
hangPowerClean|Hang power clean|From just above the knee, snap the hips, elbows through fast.|power|bb|3|lb,sh,wr,kn||glutes,hams,quads,traps/upperback,calves|CCZK0ouzd4A|باور كلين من التعليق|olympic weightlifting
hangClean|Hang clean|From the hang, pull tall, catch low, stand up.|power|bb|3|lb,sh,wr,kn||glutes,hams,quads,traps/upperback|ef2d9yDVGIA|كلين من التعليق|olympic weightlifting
highHangClean|High-hang clean|Start tall with a small dip, jump and pull under.|power|bb|3|lb,sh,wr,kn||glutes,quads,traps/hams,upperback|mXCkIdYIWVs|كلين من تعليق عالي|olympic weightlifting
blockClean|Block clean|Bar starts on blocks. Same pull, less strain on the back.|power|bb|3|sh,wr,kn||glutes,quads,traps/hams,upperback|T4EAdzwVEg4|كلين من على المكعبات|olympic weightlifting
muscleClean|Muscle clean|No dip under the bar. Pull high and turn it over to the shoulders.|power|bb|3|sh,wr||traps,delts,upperback/glutes,hams|vO5JVdcY1jg|ماسل كلين|olympic weightlifting
tallClean|Tall clean|Start tall with no dip, pull yourself under, catch low.|power|bb|3|sh,wr,kn||traps,quads/upperback,glutes|Un3Mb64LV-E|كلين من الوقوف الكامل|olympic weightlifting
cleanJerk|Clean and jerk|Clean to the shoulders, reset, dip and drive overhead.|power|bb|3|lb,sh,wr,kn||glutes,quads,hams,delts/traps,triceps,upperback|aKYrGZQUEMg|كلين آند جيرك|olympic weightlifting
cleanPress|Barbell clean and press|Clean to the shoulders, ribs down, press overhead.|power|bb|3|lb,sh,wr||glutes,hams,delts/traps,triceps,quads|KhcU6Sb5Buc|كلين ثم ضغط بالبار|
snatch|Snatch|One pull from the floor to overhead, caught in a full squat.|power|bb|3|lb,sh,wr,kn||glutes,hams,quads,traps/delts,upperback|1Lv1IyigIUY|سناتش|olympic weightlifting squat snatch
powerSnatch|Power snatch|Wide grip, snap the hips, catch overhead above a half squat.|power|bb|3|lb,sh,wr||glutes,hams,traps/delts,upperback,quads|ydHHsju1-Nc|باور سناتش|olympic weightlifting
hangSnatch|Hang snatch|From the hang, pull tall, punch up and drop under.|power|bb|3|lb,sh,wr,kn||glutes,hams,traps/delts,upperback,quads|QZU7URo6HME|سناتش من التعليق|olympic weightlifting
hangPowerSnatch|Hang power snatch|From above the knee, snap the hips, catch tall overhead.|power|bb|3|lb,sh,wr||glutes,hams,traps/delts,upperback|SpDPcj0W3Yw|باور سناتش من التعليق|olympic weightlifting
blockSnatch|Block snatch|Bar on blocks at the knee, pull tall and drop under.|power|bb|3|sh,wr,kn||glutes,quads,traps/delts,upperback|hWLOXxFDz9o|سناتش من على المكعبات|olympic weightlifting
muscleSnatch|Muscle snatch|Legs stay tall. Pull high, turn over and press out.|power|bb|3|sh,wr||traps,delts,upperback/glutes,hams|nJmtGVutszE|ماسل سناتش|olympic weightlifting
tallSnatch|Tall snatch|Start tall, pull yourself under the bar fast.|power|bb|3|sh,wr,kn||traps,delts/quads,upperback|UpDy-VNnUuo|سناتش من الوقوف الكامل|olympic weightlifting
snatchBalance|Snatch balance|Small dip, punch the bar up and drop into an overhead squat.|power|bb|3|sh,wr,kn||quads,delts,glutes/upperback,abs|8KKQTdnxWso|توازن السناتش|olympic weightlifting
pushJerk|Push jerk|Dip, drive, punch under with bent knees, stand tall.|power|bb|3|sh,lb,wr,kn||delts,quads,glutes/triceps,traps|uGh1RHICSsk|بوش جيرك|power jerk olympic weightlifting
splitJerk|Split jerk|Dip, drive, land in a split, front foot back first.|power|bb|3|sh,lb,wr,kn||delts,quads,glutes/triceps,traps|na3w9wasQpM|سبليت جيرك|olympic weightlifting
squatJerk|Squat jerk|Drive the bar up and catch it in a deep squat.|power|bb|3|sh,lb,wr,kn||delts,quads,glutes/triceps,traps|Yh9GuPyJDuE|سكوات جيرك|olympic weightlifting
behindJerk|Behind-the-neck jerk|Bar on the upper back, dip straight, drive and lock out.|power|bb|3|sh,wr,kn||delts,quads,glutes/triceps,traps|q0fBwTWNYzU|جيرك من خلف الرقبة|olympic weightlifting
jerkDip|Jerk dip and drive|Heavy bar in the rack, short straight dip, drive up on the feet.|power|bb|3|kn,wr||quads,glutes/calves,abs|-hpclLozmkY|هبوط ودفع الجيرك|olympic weightlifting
cleanPull|Clean pull|Pull like a clean, finish tall with a shrug, arms long.|power|bb|3|lb||glutes,hams,traps/quads,upperback|L--r1JbkAn4|سحب الكلين|olympic weightlifting
snatchPull|Snatch pull|Wide grip, finish tall with a shrug, bar close.|power|bb|3|lb||glutes,hams,traps/quads,upperback|G1QygZ3Kd3w|سحب السناتش|olympic weightlifting
cleanHighPull|Clean high pull|Finish the pull tall, elbows high and out.|power|bb|3|lb,sh||glutes,traps,hams/delts,upperback|er9Rc2S_kLA|سحب عالي للكلين|olympic weightlifting
snatchHighPull|Snatch high pull|Wide grip, full extension, elbows high.|power|bb|3|lb,sh||glutes,traps,hams/delts,upperback|9WRp0a5hcb0|سحب عالي للسناتش|olympic weightlifting
cleanDL|Clean deadlift|Clean grip and posture, chest up, stand under control.|hinge|bb|3|lb|M|quads,glutes,hams/upperback,traps|-vMSNne4wVM|رفعة مميتة بوضعية الكلين|olympic weightlifting
sotsPress|Sots press|Sit in a deep squat and press the light bar up.|vpush|bb|3|sh,kn||delts,triceps/quads,upperback|nFClOkvl3Ok|ضغط سوتس من القرفصاء|
thruster|Barbell thruster|Front squat, then use the drive to press overhead.|power|bb|2|sh,lb,wr,kn||quads,glutes,delts/triceps,abs|8FhjyoAlaFg|ثراستر بالبار|squat to press
bearComplex|Bear complex|Clean, front squat, press, back squat, press. No rest between.|cardio|bb|3|sh,lb,wr,kn||quads,glutes,delts/traps,triceps,hams|XME12YrSdWs|تمرين الدب المركب|barbell complex
clusterBB|Barbell cluster|Every rep starts from the floor: squat clean straight into a thruster.|cardio|bb|3|sh,lb,wr,kn||quads,glutes,delts/traps,hams|0sjSTNLmrmE|كلاستر بالبار|
sdhp|Sumo deadlift high pull|Wide stance, hips snap, pull the bar to the collarbones.|power|bb|3|sh,lb||glutes,hams,traps/delts,quads|jsagEnYmoIE|رفعة سومو مع سحب عالي|crossfit
bbJumpSq|Barbell jump squat|Very light bar, quarter dip, jump, soft landing.|power|bb|3|kn,an,lb||quads,glutes/calves|2NRHYu_3mwA|سكوات مع قفز بالبار|
lmSquat|Landmine squat|Hold the bar end at the chest, sit down tall.|squat|lm|1||MA||5q2d7rO6E_8|سكوات باللاندماين|
lmHack|Landmine hack squat|Lean back into the bar on your shoulder, feet forward, sit down.|squat|lm|2|kn|||nRQRES3JQJ8|هاك سكوات باللاندماين|
lmSumoSq|Landmine sumo squat|Wide stance over the bar end, arms long, knees out.|squat|lm|1|||glutes,adductors,quads/hams|9GJ4AoAU-yU|سكوات سومو باللاندماين|
lmRevLunge|Landmine reverse lunge|Bar end at one shoulder, step back, stand tall.|lunge|lm|2|kn|uA||PLzrlx9URiM|اندفاع خلفي باللاندماين|
lmLatLunge|Landmine lateral lunge|Bar end at the chest, step wide and sit into the hip.|lunge|lm|2|kn,gr|u|adductors,glutes,quads/|pNErhWBcmq8|اندفاع جانبي باللاندماين|
lmRDL|Landmine Romanian deadlift|Hinge over the bar end, flat back, stand tall.|hinge|lm|1|lb|||CLZb36l4JGg|رفعة رومانية باللاندماين|
lmSLRDL|Landmine single-leg Romanian deadlift|Hold the bar end across from the standing leg, hips square.|hinge|lm|2||uA||dLCB8fbjKzE|رفعة رومانية بساق واحدة باللاندماين|
lmDL|Landmine deadlift|Straddle the bar end, flat back, push the floor away.|hinge|lm|1|lb|||DBBfySWQC78|رفعة مميتة باللاندماين|
lmRow1|Single-arm landmine row|Hinge beside the bar, pull the end to the hip.|hpull|lm|2|lb|u||gEROPm2NAl0|تجديف بذراع واحدة باللاندماين|
lmStandPress|Standing single-arm landmine press|Staggered stance, press up and forward, reach at the end.|vpush|lm|1||uMA||N429zMVCaMI|ضغط بذراع واحدة وقوفًا باللاندماين|
lmTwoPress|Two-hand landmine press|Both hands on the bar end, lean in, press up and forward.|vpush|lm|1||MA|delts,chest/triceps|DJweKcU86pg|ضغط بيدين باللاندماين|
lmTallKneel|Tall-kneeling landmine press|Both knees down, glutes tight, press up and forward.|vpush|lm|1|||delts,chest/triceps,abs|nYPIX0u8BFU|ضغط على الركبتين باللاندماين|
lmThruster|Landmine thruster|Squat with the bar end, then drive it up and forward.|power|lm|2|kn,sh||quads,glutes,delts/triceps|cjsQbcr2msw|ثراستر باللاندماين|
lmCleanPress|Landmine clean and press|Pull from the floor to the shoulder, then press.|power|lm|2|sh,lb|u|glutes,hams,delts/traps,triceps|RWjlpHG1JyU|كلين ثم ضغط باللاندماين|
lmPushPress|Landmine push press|Small dip, drive the bar end up with one arm.|power|lm|2|sh|u|delts,triceps/quads,glutes|nch0T42DGqA|ضغط بدفع الساقين باللاندماين|
lmSplitJerk|Landmine split jerk|Dip, drive, punch the bar up and land in a split.|power|lm|3|sh,kn|u|delts,quads,glutes/triceps|qGlV2Duczv8|سبليت جيرك باللاندماين|
lmChest|Landmine squeeze press|Palms pressed together on the bar end, push out from the chest.|hpush|lm|1|||chest/delts,triceps|21jQLOeFf2c|ضغط الصدر بالعصر باللاندماين|
lmFloorPress|Landmine floor press|Lie beside the bar, press one end up, elbow touches down.|hpush|lm|2||u||ZsOVyR8KFtA|ضغط من الأرض باللاندماين|
lmLat|Landmine lateral raise|Bar end across the body, sweep it up and out.|lat|lm|2|sh|u||HR5PUufezO4|رفرفة جانبية باللاندماين|
lmKneelRot|Half-kneeling landmine rotation|Hips still, sweep the bar end from hip to hip.|coreAR|lm|2|lb|||wWly2G4Aznw|دوران باللاندماين على ركبة واحدة|
lmLungePress|Landmine lunge to press|Step back into a lunge, stand and press with the same arm.|lunge|lm|2|kn,sh|u|quads,glutes,delts/triceps,abs|ZaWwZZoDjbw|اندفاع مع ضغط باللاندماين|
dbSquat|Dumbbell squat|Dumbbells by your sides, chest tall, sit between the hips.|squat|db|1||MA||OTyb4YUDYYY|سكوات بالدمبل|suitcase squat
dbFrontSq|Dumbbell front squat|Dumbbells on the shoulders, elbows up, sit straight down.|squat|db|2|kn|M||0hw86JiWjCM|سكوات أمامي بالدمبل|
dbHeelSq|Heels-elevated goblet squat|Heels on a wedge, dumbbell at the chest, knees forward.|squat|db|1|kn|A|quads/glutes|8_6qdQ-TaNY|سكوات جوبلت مع رفع الكعبين|cyclist squat
gobletPause|Pause goblet squat|Sit at the bottom for three breaths of tension, then stand.|squat|db|1||||Sew4hvkSoqg|سكوات جوبلت مع توقف|
dbBulgGoblet|Goblet Bulgarian split squat|One dumbbell at the chest, back foot on a bench, torso tall.|lunge|db|2|kn|u||TVGZetP-1ws|سكوات بلغاري جوبلت|
dbWalkLungeOh|Single-arm overhead walking lunge|One dumbbell locked out overhead, ribs down, long steps.|lunge|db|3|kn,sh|u|quads,glutes/abs,delts|KCR_WWyZrIM|اندفاع بالمشي ودمبل فوق الرأس|
dbFwdLunge|Dumbbell forward lunge|Step out, drop straight down, push back to standing.|lunge|db|1|kn|uA||x9uhdK9eTqE|اندفاع أمامي بالدمبل|
dbLatLunge|Dumbbell lateral lunge|Dumbbell at the chest, sit into one hip, other leg long.|lunge|db|1|kn,gr|uA|adductors,glutes,quads/hams|8ANwlFziwtk|اندفاع جانبي بالدمبل|side lunge
dbCurtsy|Dumbbell curtsy lunge|Step behind and across, drop down, push through the front heel.|lunge|db|2|kn|u|glutes,quads/adductors|G-3EuOV_a4s|اندفاع متقاطع بالدمبل|
dbDefRevLunge|Deficit reverse lunge|Front foot on a step, reach the back leg long, sink deep.|lunge|db|2|kn|u||isdXz2jF0hk|اندفاع خلفي من ارتفاع|
dbLatStep|Lateral step-up|Stand side-on to the box, drive up through the whole foot.|lunge|db|1|kn|u||AiSC6QeTm2o|صعود جانبي على الصندوق|
dbCrossStep|Crossover step-up|Step across your body onto the box, stand up tall.|lunge|db|2|kn|u|glutes,quads/adductors|PNgsOU3EjrQ|صعود متقاطع على الصندوق|
dbCossack|Dumbbell cossack squat|Dumbbell at the chest, shift side to side, sit low.|lunge|db|2|kn,gr|u|adductors,quads,glutes/|RoOYQcvtY70|سكوات القوزاق بالدمبل|
dbStiffDL|Dumbbell stiff-leg deadlift|Legs nearly straight, dumbbells toward the shoelaces, long spine.|hinge|db|1|lb|||WuAlG7Fm54A|رفعة بساقين شبه مستقيمتين بالدمبل|SLDL
dbDeadlift|Dumbbell deadlift|Dumbbells outside the feet, flat back, push the floor away.|hinge|db|1|lb|MA||YQgs03p3UxE|رفعة مميتة بالدمبل|
dbSumoDL|Dumbbell sumo deadlift|Wide stance, one dumbbell between the feet, chest up.|hinge|db|1|lb|A|glutes,adductors,hams/quads,lowerback|uohDH-PncpY|رفعة سومو بالدمبل|
dbBStance|B-stance dumbbell Romanian deadlift|Front foot does the work, back toes for balance, hips back.|hinge|db|1||uA||Zgh-y8uXuCs|رفعة رومانية بوقفة متدرجة بالدمبل|staggered stance kickstand
dbGM|Dumbbell good morning|Dumbbell hugged to the chest, hips back, long spine.|hinge|db|1|lb|||9prcXIdXev0|تحية الصباح بالدمبل|
dbThrust|Dumbbell hip thrust|Shoulders on a bench, dumbbell on the hips, ribs down.|glute|db|1||MA||QqtLsnNthbA|دفع الورك بالدمبل|
dbSlThrust|Single-leg dumbbell hip thrust|One heel drives, hips level, dumbbell on the working side.|glute|db|2||u||7F8cE3j2-1k|دفع الورك بساق واحدة بالدمبل|
dbFrogBridge|Dumbbell frog pump|Soles together, knees wide, short fast squeezes.|glute|db|1||A||S8PtspxnUo0|ضخ الضفدع بالدمبل|frog pump
dbLegCurl|Lying dumbbell leg curl|Face down on a bench, dumbbell between the feet, curl the heels in.|ham|db|2||||fxJVU9b9naw|ثني الساقين بالدمبل مستلقيًا|hamstring curl
dbCalf|Standing dumbbell calf raise|Balls of the feet on a plate, rise tall, pause.|calf|db|1||A||8sT7Ne3Kzwc|رفع السمانة وقوفًا بالدمبل|
dbSeatCalf|Seated dumbbell calf raise|Dumbbells on the knees, full range at the ankle.|calf|db|1||A||6081A4WFCC4|رفع السمانة جلوسًا بالدمبل|
dbDecline|Decline dumbbell press|Feet locked, lower beside the lower chest, press up.|hpush|db|2|sh|M||_HL8Y7iwCPg|ضغط الصدر على بنش منحدر بالدمبل|
dbSqueeze|Dumbbell squeeze press|Push the dumbbells together all the way down and up.|hpush|db|1||A|chest/triceps,delts|G2j_lJf6ljk|ضغط الصدر بعصر الدمبلين|hex press
saBench|Single-arm dumbbell bench press|One dumbbell, hips and ribs stay square.|hpush|db|2||u|chest,triceps/delts,abs,obliques|NMes2aQzJUA|ضغط الصدر بذراع واحدة|
saFloorPress|Single-arm dumbbell floor press|One arm presses, the body stays flat.|hpush|db|1||u||OTroMQs8F3s|ضغط من الأرض بذراع واحدة|
altBench|Alternating dumbbell bench press|Keep one arm locked out while the other lowers and presses.|hpush|db|2||u||EH1G9tU_5cY|ضغط الصدر بالتناوب بالدمبل|
dbCloseBench|Close-grip dumbbell press|Palms face each other, elbows tight to the ribs.|hpush|db|1|||triceps,chest/delts|KkdsNbAHuRo|ضغط ضيق بالدمبل|
dbInclineFly|Incline dumbbell fly|Low incline, soft elbows, open wide and hug back.|fly|db|1|sh|A||ozAhti8BK6s|تفتيح مائل بالدمبل|
dbDeclineFly|Decline dumbbell fly|Feet locked, soft elbows, arms meet over the lower chest.|fly|db|2|sh|||0CnXvzNNYOk|تفتيح منحدر بالدمبل|
ngIncline|Neutral-grip incline dumbbell press|Palms face each other, low incline, elbows near the ribs.|hpush|db|1||MA||OHCEDZLAp5Q|ضغط علوي بقبضة محايدة بالدمبل|
dbStandOHP|Standing dumbbell shoulder press|Glutes tight, ribs down, press straight up.|vpush|db|1|sh|M||wO0l5jW2NtQ|ضغط الكتف وقوفًا بالدمبل|
dbPushPress|Dumbbell push press|Small dip, drive with the legs, lock out overhead.|power|db|2|sh||delts,triceps/quads,glutes|J5HLrCBQXdo|ضغط بدفع الساقين بالدمبل|
dbAltOHP|Alternating dumbbell shoulder press|Press one at a time, body still.|vpush|db|1|sh|u||HCQxpsZflHk|ضغط الكتف بالتناوب بالدمبل|
dbSeesaw|See-saw press|One dumbbell goes up as the other comes down.|vpush|db|2|sh|u||VFegEl941Rk|ضغط الكتف المتأرجح|
saOHP|Single-arm dumbbell overhead press|One arm presses, no leaning to the side.|vpush|db|1|sh|u|delts,triceps/abs,obliques|yFgmgtnWP_0|ضغط الكتف بذراع واحدة بالدمبل|
dbHalfKneelOHP|Half-kneeling dumbbell press|Glute of the down knee tight, press by the ear.|vpush|db|1|sh|uA|delts,triceps/abs|Y1rfkUyljYw|ضغط الكتف على ركبة واحدة بالدمبل|
dbZPress|Dumbbell Z press|Sit on the floor, legs long, press without leaning back.|vpush|db|3|sh,lb|||8eZbereH8uw|ضغط زد بالدمبل|
dbCuban|Cuban press|Light. Upright row, rotate up, press overhead, reverse.|cuff|db|2|sh||reardelts,delts/traps,upperback|56Jyp85IJhI|ضغط كوبي|cuban rotation
dbScaption|Scaption raise|Arms in a wide V, thumbs up, lift to shoulder height.|lat|db|1|||delts/traps,upperback|_AtgJ8eOes4|رفع في مستوى لوح الكتف|full can
dbLeanLat|Leaning dumbbell lateral raise|Hold a rack, lean away, lift the free arm.|lat|db|1|sh|u||gv_n_O4qWjA|رفرفة جانبية مع الميل|
dbSeatLat|Seated dumbbell lateral raise|Sit tall, lead with the elbows, no swing.|lat|db|1|sh|A||zt2NMQNJnMs|رفرفة جانبية جلوسًا|
dbInclineLat|Incline side-lying lateral raise|Lie side-on to an incline bench, lift from the hip to shoulder height.|lat|db|2|sh|u||KsoFrzJrd2E|رفرفة جانبية مستلقيًا على بنش مائل|
dbPartialLat|Lateral raise partials|Heavier dumbbells, short swings from the bottom half.|lat|db|2|sh|||ryohimlW8mU|رفرفة جانبية جزئية|power partials
dbW|Dumbbell W raise|Hinge over, elbows bent, squeeze into a W.|rear|db|1|lb|||yTX6xwd8VoA|رفع على شكل W بالدمبل|
dbCsRear|Chest-supported rear-delt raise|Chest on an incline bench, sweep the arms wide.|rear|db|1||A||YB6aY-kCKac|رفرفة خلفية مع دعم الصدر|
dbRearRow|Dumbbell rear-delt row|Elbows wide, pull to the upper ribs.|rear|db|1|lb||reardelts,upperback/biceps|PDN7-kZrLLc|تجديف الكتف الخلفي بالدمبل|
dbUpright|Dumbbell upright row|Elbows lead, dumbbells close, stop at chest height.|lat|db|2|sh||delts,traps/biceps|CXSsC_-H6yo|سحب عمودي بالدمبل|
dbBentRow|Two-arm dumbbell bent-over row|Flat back, palms in, pull both to the hips.|hpull|db|1|lb|MA||z0rtLeSW5Cc|تجديف بالدمبلين منحنيًا|
krocRow|Kroc row|Heavy one-arm row with a little body drive. Straps are fine.|hpull|db|3|lb|u||umIIyhWKUMs|تجديف كروك الثقيل|
helmsRow|Helms row|Chest against a high incline bench, hinge, pull to the hips.|hpull|db|2||||fmwEUCNG960|تجديف هيلمز|chest supported
sealDbRow|Dumbbell seal row|Lie face down on a high bench, pull both dumbbells up.|hpull|db|1||M||E76tuPVJ1X4|تجديف بالدمبل منبطحًا على البنش|
dbBatwing|Batwing row hold|Chest on a bench, hold the dumbbells at the ribs.|hpull|db|2||t15||LiJ5_HlRz2E|تجديف الخفاش مع الثبات|isometric
renegade|Renegade row|High plank on dumbbells, row one side, hips stay square.|hpull|db|2|wr,sh|u|upperback,lats,abs/obliques,biceps|qmZJhocQVlM|تجديف من وضع البلانك|
threePointRow|Three-point dumbbell row|One hand on a bench, feet wide, pull to the pocket.|hpull|db|1||uA||gDWOPAGf_NM|تجديف ثلاثي الارتكاز|
gorillaRow|Gorilla row|Hinge over two weights, push one into the floor as you row the other.|hpull|kb|2|lb|uM||7pXpoHBCBxU|تجديف الغوريلا|
dbSaShrug|Single-arm dumbbell shrug|Hold a rack, lean a little, shoulder straight up.|shrug|db|1||u||6t6Zc6UVXlA|هز كتف واحد بالدمبل|
dbInclineShrug|Chest-supported dumbbell shrug|Chest on an incline bench, squeeze the shoulder blades up and back.|shrug|db|1||A|traps,upperback/|Hp6cdio8DDA|هز الكتفين مع دعم الصدر|kelso shrug
dbSeatCurl|Seated dumbbell curl|Sit tall, elbows by the ribs, turn the palms up.|bi|db|1|el|||16v_0ET03Oo|ثني البايسبس جلوسًا بالدمبل|
altCurl|Alternating dumbbell curl|One arm at a time, turn the palm up as you curl.|bi|db|1|el|u||FHY_2t7R714|ثني البايسبس بالتناوب|
inclineHammer|Incline hammer curl|Lie back, arms hang, palms face in.|bi|db|2|sh|||8Af8ZxOsG2o|ثني المطرقة على بنش مائل|
preacherHammer|Preacher hammer curl|Upper arm on the pad, thumb up, curl.|bi|db|1||u||sssbpt4XsG8|ثني المطرقة على بنش لاري|
dbRevCurl|Dumbbell reverse curl|Palms down, elbows still, curl up.|bi|db|1|wr||forearms,biceps/|kMlOyX_yYOY|ثني بقبضة معكوسة بالدمبل|
waiterCurl|Waiter curl|One dumbbell held flat by the top plate, curl up level.|bi|db|1|wr|||COfQhg7HzRM|ثني النادل|
dbSpider|Dumbbell spider curl|Chest on a steep bench, arms hang, squeeze the top.|bi|db|1||||kGqolibR7jk|ثني العنكبوت بالدمبل|
dbLyingCurl|Lying dumbbell curl|Lie flat on a high bench, arms hang, curl without moving the elbows.|bi|db|2|sh,el|||KQGxLgupcww|ثني البايسبس مستلقيًا بالدمبل|supine curl
dbKick|Dumbbell triceps kickback|Hinge over, upper arm still, straighten the elbow.|tri|db|1||uA||uCIHDiZiG04|ركلة الترايسبس بالدمبل|
tatePress|Tate press|Elbows wide, dumbbells touch the chest, extend up.|tri|db|2|el|||xG1qAx_fhy4|ضغط تيت|
saOhExt|Single-arm overhead triceps extension|Elbow by the ear, lower behind the head, extend.|tri|db|1|el,sh|u||_w3ggqafzqU|تمديد الترايسبس فوق الرأس بذراع واحدة|french press
dbRollExt|Rolling triceps extension|Roll the dumbbells to the shoulders, extend, then press.|tri|db|2|el|||MrOTc77eR9g|تمديد الترايسبس المتدحرج|
inclineDbExt|Incline dumbbell triceps extension|Lie on an incline, elbows up, lower beside the head.|tri|db|1|el|||WY66RDAoHmA|تمديد الترايسبس على بنش مائل بالدمبل|
dbProSup|Dumbbell pronation and supination|Hold one end, forearm on a bench, rotate the palm down and up.|fore|db|1|wr|u||iB_Vw3xIJKM|تدوير الساعد بالدمبل|
radialDev|Radial deviation with a dumbbell|Hold one end, arm by your side, tip the front up.|fore|db|1|wr|u||vtOGhDvTwds|رفع الرسغ نحو الإبهام|
ulnarDev|Ulnar deviation with a dumbbell|Hold one end, arm by your side, tip the back up.|fore|db|1|wr|u||wnBMDEKiCQw|رفع الرسغ نحو الخنصر|
dbSideBend|Dumbbell side bend|One dumbbell, slide it down the thigh, stand tall.|coreLat|db|1|lb|u||44DazvtgpGE|ميل جانبي بالدمبل|oblique
dbWoodchop|Dumbbell woodchop|Turn through the hips, sweep from the knee to the opposite shoulder.|coreAR|db|1|lb|u||kiADsJ5CdhU|تقطيع الحطب بالدمبل|
dbSitup|Dumbbell sit-up|Dumbbell on the chest, curl up, lower with control.|coreFlex|db|2|lb|||w3giolCm4fI|تمرين المعدة بالدمبل|weighted sit-up
dbDeadBug|Dumbbell dead bug|Dumbbells over the chest, low back down, one arm and leg reach.|coreAE|db|1||u||ujf_pPVjE4c|الحشرة الميتة بالدمبل|
dbPullThrough|Plank dumbbell pull-through|High plank, drag the dumbbell across, hips still.|coreAR|db|2|wr|u||zmwH3ke8O-8|سحب الدمبل من وضع البلانك|plank drag
dbThruster|Dumbbell thruster|Front squat, then drive both dumbbells overhead.|power|db|2|sh,kn||quads,glutes,delts/triceps,abs|qnOikHllwWc|ثراستر بالدمبل|squat to press
dbSnatch|Dumbbell snatch|One pull from the floor to overhead, close to the body.|power|db|2|sh,lb|u|glutes,hams,delts/traps,quads|6Z6aU3GTHZk|سناتش بالدمبل|
dbClean|Dumbbell clean|Snap the hips, catch the dumbbells on the shoulders.|power|db|2|lb,sh||glutes,hams,traps/quads,delts|7fHjE4paZXk|كلين بالدمبل|
dbCleanPress|Dumbbell clean and press|Clean to the shoulders, then press overhead.|power|db|2|lb,sh||glutes,hams,delts/traps,triceps|brALNhS276E|كلين ثم ضغط بالدمبل|
dbHangSnatch|Dumbbell hang snatch|From the knee, snap the hips, punch overhead.|power|db|2|sh,lb|u|glutes,hams,delts/traps|kh5wuF6x0ts|سناتش من التعليق بالدمبل|
manMaker|Man maker|Push-up, row each side, clean, then press overhead.|cardio|db|3|sh,wr,lb||chest,upperback,quads,delts/abs,glutes,triceps|DjTryuo3T6s|تمرين مان ميكر|
devilPress|Devil press|Burpee on the dumbbells, then swing them overhead in one move.|cardio|db|3|sh,lb,wr||glutes,hams,delts/chest,quads,abs|g6XUq1GpYRg|ديفل برس|burpee snatch
dbBurpee|Dumbbell burpee deadlift|Burpee with hands on the dumbbells, then stand up with them.|cardio|db|2|lb,wr||glutes,hams,chest/quads,abs|hb4ws5xlblo|بيربي مع رفعة بالدمبل|
dbSwing|Dumbbell swing|Hike it back, snap the hips, arms stay long.|hinge|db|2|lb|||9Gz_SnmiKCg|أرجحة الدمبل|
dbSkierSwing|Skier swing|A dumbbell in each hand outside the legs, hinge and snap.|power|db|2|lb||glutes,hams/lowerback,delts|Wo8MjZgImvE|أرجحة المتزلج|
dbJumpSq|Dumbbell jump squat|Light dumbbells, quarter dip, jump, soft landing.|power|db|2|kn,an||quads,glutes/calves|ELJiaOPsI-g|سكوات مع قفز بالدمبل|
dbSquatCurlPress|Squat, curl and press|Squat, curl as you stand, press overhead.|cardio|db|1|sh||quads,glutes,biceps,delts/triceps|fPhQx2r7mgA|سكوات ثم ثني ثم ضغط|full body combo
dbLungeCurl|Lunge with biceps curl|Step back into a lunge, curl at the bottom.|lunge|db|1|kn|u|quads,glutes,biceps/hams|uR5yaaQ2KdQ|اندفاع مع ثني البايسبس|
dbLungePress|Reverse lunge to overhead press|Step back, stand tall, press overhead.|lunge|db|2|kn,sh|u|quads,glutes,delts/triceps,abs|BDbqZlDFR7A|اندفاع خلفي مع ضغط الكتف|
dbRdlRow|Romanian deadlift to row|Hinge, row at the bottom, stand up tall.|hinge|db|2|lb||hams,glutes,upperback/lats,biceps|NcrOitNgHfI|رفعة رومانية مع تجديف|
farmerMarch|Dumbbell farmer march|March on the spot, knee to hip height, stay tall.|carry|db|1||t30||my-oyh7WEhI|مشي المزارع في المكان|
dbFrontCarry|Dumbbell front-rack carry|Dumbbells on the shoulders, ribs down, walk tall.|carry|db|1||t30|abs,upperback/delts,glutes|FQjpIlG9NF8|حمل الدمبلين أمام الكتفين مع المشي|
crossCarry|Cross-body carry|One weight overhead, one by your side, walk without leaning.|carry|db|3|sh|t30u|delts,obliques,forearms/abs,traps|DFxzVdW6vjY|حمل متقاطع مع المشي|
dbTibRaise|Dumbbell tibialis raise|Sit on a bench, dumbbell between the feet, pull the toes up.|tib|db|1||A||xNqb0tSvrz0|رفع مقدمة القدم بالدمبل|shin raise
poliquinStep|Poliquin step-up|Heel raised on a wedge, tap the other heel down in front.|quad|db|2|kn|u||PmNypZBCcgY|صعود بوليكوين للركبة|patellar step down vmo
petersenStep|Petersen step-up|On the ball of the foot, straighten the knee as the heel lowers.|quad|db|1||u||GDcgnSml6Ac|صعود بيترسن|vmo knee
dbWindmill|Dumbbell windmill|Dumbbell overhead, hips to the side, other hand slides down the leg.|coreLat|db|2|sh,lb|u|obliques,delts/hams,glutes|BUCD9aHk9nU|الطاحونة بالدمبل|
dbArmbar|Dumbbell arm bar|Lie down, dumbbell straight up, roll the hips over.|cuff|db|2|sh|u|reardelts,upperback/delts,obliques|NkNuFq6cAag|تثبيت الكتف بالدمبل على الجانب|
dbER90|Dumbbell 90/90 external rotation|Elbow on the knee at shoulder height, rotate up.|cuff|db|1|sh|uA||FUEuGuvJpbs|دوران خارجي للكتف 90/90 بالدمبل|
dbIR|Side-lying internal rotation|Bottom arm, elbow at 90 degrees, rotate the dumbbell up to the belly.|cuff|db|1|sh|u|delts/chest|e1tCB3J1OQU|دوران داخلي للكتف على الجانب|
cChestPress|Standing cable chest press|Staggered stance, press forward from chest height, ribs down.|hpush|cable|1||MA||A12UEw70jio|ضغط الصدر بالكابل وقوفًا|
saCPress|Single-arm cable chest press|Press one handle, do not let the body turn.|hpush|cable|1||u|chest,triceps/abs,obliques|m5t2Q5wHGfY|ضغط الصدر بالكابل بذراع واحدة|
cInclinePress|Incline cable press|Bench between the pulleys, press up and together.|hpush|cable|2||M||u_FUPxXYKYI|ضغط علوي بالكابل|
cBenchPress|Flat bench cable press|Bench between low pulleys, press up over the chest.|hpush|cable|2||||1FIKCahP8po|ضغط الصدر بالكابل على البنش|
cBenchFly|Flat bench cable fly|Bench between low pulleys, soft elbows, hug up.|fly|cable|1|sh|||GtPrjGbpcic|تفتيح بالكابل على البنش|
cInclineFly|Incline cable fly|Low incline between the pulleys, meet over the upper chest.|fly|cable|1|sh|A||QDkFWmZqVgk|تفتيح مائل بالكابل|
saCFly|Single-arm cable fly|Reach across the midline, keep the chest square.|fly|cable|1|sh|u||4-xGj5HJobA|تفتيح بالكابل بذراع واحدة|
seatedCFly|Seated cable fly|Back on the pad, arms soft, bring the hands together.|fly|cable|1||A||sgerBKynRWA|تفتيح بالكابل جلوسًا|
closePulldown|Close-grip lat pulldown (V-bar)|V handle, chest up, pull to the upper chest.|vpull|cable|1||MA||lYCgyaGpoDk|سحب علوي بقبضة ضيقة|
underPulldown|Underhand lat pulldown|Palms toward you, elbows down to the ribs.|vpull|cable|1|el|MA|lats,biceps/upperback|5YC67yVpBGE|سحب علوي بقبضة معكوسة|reverse grip supinated
halfKneelPull|Half-kneeling lat pulldown|One knee down, reach high, drive the elbow to the hip.|vpull|cable|1||u||0P-4zHtxrPg|سحب علوي على ركبة واحدة|
crossPulldown|Cross-body lat pulldown|Reach up and across, pull the elbow to your side.|vpull|cable|2||u||IpSu13klaaQ|سحب علوي متقاطع|
ropeStraight|Rope straight-arm pulldown|Arms long, hinge a little, sweep the rope to the hips.|vpull|cable|1||A|lats/triceps,upperback|eKJUJ2eFPUY|سحب بذراعين مستقيمتين بالحبل|
cPullover|Lying cable pullover|Lie on a bench, arms long, pull from behind the head to the hips.|vpull|cable|2|sh||lats/chest,triceps|UGX2j9SHYv8|بول أوفر بالكابل مستلقيًا|
kneelPulldown|Kneeling lat prayer|Kneel far back, hinge over, pull the rope to the knees.|vpull|cable|1|||lats/upperback|y9oGtscQHxc|سحب الصلاة للظهر بالكابل|lat prayer
wideRow|Wide-grip seated cable row|Long bar, elbows out, pull to the lower chest.|hpull|cable|1||MA|upperback,reardelts/lats,biceps|5MFkxugC85M|تجديف بالكابل بقبضة واسعة|
underRow|Underhand seated cable row|Palms up, elbows tight, pull to the belt.|hpull|cable|1|el||lats,upperback/biceps|d5-m8Bb5eIU|تجديف بالكابل بقبضة معكوسة|
ropeRow|Rope cable row|Pull the rope apart as the hands reach the ribs.|hpull|cable|1||A||Cr0dDt8f3tc|تجديف بالحبل على الكابل|
standCRow|Standing cable row|Quarter squat, body still, pull to the ribs.|hpull|cable|1||A||x44lGCT9ylo|تجديف بالكابل وقوفًا|
saSeatRow|Single-arm seated cable row|Reach long, pull to the hip, no twist.|hpull|cable|1||uA||IzhLMqxUSO8|تجديف جلوسًا بذراع واحدة بالكابل|
highRowC|Kneeling high cable row|Kneel, reach up, pull the elbows down and back.|hpull|cable|1|||upperback,lats/reardelts,biceps|j4auI5G-lQo|تجديف عالي بالكابل على الركبتين|
squatRow|Cable squat to row|Sit into a squat as the arms reach, stand and row.|hpull|cable|1|||upperback,quads,glutes/lats,biceps|4wlZUQ5KrS4|سكوات مع تجديف بالكابل|
cOHP|Cable shoulder press|Handles at shoulder height, press up without leaning.|vpush|cable|1|sh|||r8PGETDJzao|ضغط الكتف بالكابل|
cFrontRaise|Cable front raise|Face away, raise to shoulder height.|lat|cable|1|sh||delts/|NdQE5Fhfqn4|رفع أمامي بالكابل|
behindCLat|Behind-the-back cable lateral raise|Cable behind you, lead with the elbow.|lat|cable|1||uA||1wq4AySe2gg|رفرفة جانبية بالكابل من خلف الظهر|
leanCLat|Leaning cable lateral raise|Hold the post, lean away, lift to shoulder height.|lat|cable|2||u||I13rfP__p8k|رفرفة جانبية بالكابل مع الميل|
cUprightWide|Single-arm cable upright row|Elbow leads up and out, stop at chest height.|lat|cable|2|sh|u|delts,traps/|TYLh3R2z67I|سحب عمودي بالكابل بذراع واحدة|
cRearRow|Cable rear-delt row|Cable at face height, elbows high and wide.|rear|cable|1||A|reardelts,upperback/biceps|gTOf_g4IAG0|تجديف الكتف الخلفي بالكابل|
saCRear|Single-arm cable rear-delt fly|Reach across, sweep the arm out at shoulder height.|rear|cable|1||u||tt9EmQRyLys|رفرفة خلفية بالكابل بذراع واحدة|
kneelFacePull|Half-kneeling face pull|One knee down, pull to the eyes, thumbs back.|rear|cable|1||||dYobGcqC4J4|سحب الوجه على ركبة واحدة|
cIR|Cable internal rotation|Elbow at the side, rotate the hand to the belly.|cuff|cable|1|sh|u|delts/chest|Eh8pu_wUKHU|دوران داخلي للكتف بالكابل|
cER90|Cable external rotation at 90 degrees|Elbow at shoulder height, rotate the hand up and back.|cuff|cable|2|sh|u||Bm9jhmdET7Y|دوران خارجي للكتف عند 90 درجة بالكابل|
cShrug|Cable shrug|Low pulley, arms long, lift and pause.|shrug|cable|1||A||JxaV9n9l2Y8|هز الكتفين بالكابل|
barPush|Straight-bar triceps pushdown|Elbows pinned, press to straight arms.|tri|cable|1|el|A||uHv7uy0FLTM|دفع الترايسبس للأسفل بالبار المستقيم|
revPush|Reverse-grip triceps pushdown|Palms up, elbows still, straighten the arms.|tri|cable|1|wr|||IqKUvew7wAU|دفع الترايسبس بقبضة معكوسة|
saPush|Single-arm triceps pushdown|Elbow by the ribs, extend fully.|tri|cable|1||uA||LsFfSa7TsAg|دفع الترايسبس بذراع واحدة|
cSkull|Cable skull crusher|Bench by a low pulley, lower behind the head, extend.|tri|cable|2|el|||Jz7UYRoXfPk|تمديد الترايسبس بالكابل مستلقيًا|lying cable triceps extension
saCOhExt|Single-arm cable overhead extension|Face away, elbow by the ear, extend up.|tri|cable|1|el|u||obMhH76r6ic|تمديد الترايسبس فوق الرأس بالكابل بذراع واحدة|
katana|Katana triceps extension|Draw the cable from behind the shoulder up and out.|tri|cable|2|el|u||lnGV-lGtox8|تمديد كاتانا للترايسبس|
bayesian|Bayesian cable curl|Face away from a low pulley, arm behind you, curl.|bi|cable|2|sh|u||_Z8Afknw_Fc|ثني بايزيان بالكابل|behind the body curl
highCurl|High cable curl|Arms out at shoulder height, curl to the ears.|bi|cable|1|||biceps/|w9T7gxxFbWk|ثني البايسبس العالي بالكابل|double biceps
cPreacher|Cable preacher curl|Upper arms on the pad, curl from a low pulley.|bi|cable|1||A||mSmV1FLJguM|ثني البايسبس على بنش لاري بالكابل|scott curl
saCCurl|Single-arm cable curl|Elbow by the ribs, turn the palm up, curl.|bi|cable|1||uA||Pl9mdRlDLto|ثني البايسبس بالكابل بذراع واحدة|
lyingCCurl|Lying cable curl|Lie on the floor by a low pulley, elbows pinned, curl.|bi|cable|1||||-gxzSlRnyWA|ثني البايسبس بالكابل مستلقيًا|
cRevCurl|Cable reverse curl|Palms down, wrists straight, curl up.|bi|cable|1|wr||forearms,biceps/|C2HNEz0Z17o|ثني بقبضة معكوسة بالكابل|
cWristCurl|Cable wrist curl|Forearms on the thighs, palms up, curl the wrists.|fore|cable|1|wr|||5PmAFVhcAME|ثني الرسغ بالكابل|
cSquat|Cable goblet squat|Low pulley, rope at the chest, sit straight down.|squat|cable|1||A||ia3QC9jr1eo|سكوات جوبلت بالكابل|
cZercher|Cable belt squat|Belt clipped to a low pulley, stand on steps, sit down.|squat|cable|2||||SwQQfGZfweg|سكوات الحزام بالكابل|
cRDL|Cable Romanian deadlift|Low pulley in front, hips back, arms long.|hinge|cable|1||A||PnsKpt80S30|رفعة رومانية بالكابل|
slCRDL|Single-leg cable Romanian deadlift|Hold the handle across from the standing leg, hips square.|hinge|cable|2||uA||q-FNgGobg4c|رفعة رومانية بساق واحدة بالكابل|
cRevLunge|Cable reverse lunge|Low pulley in front, step back, stand tall.|lunge|cable|2|kn|u||eDuwY8wVILI|اندفاع خلفي بالكابل|
cSplitSq|Cable split squat|Handle from a low pulley in front, drop straight down.|lunge|cable|2|kn|u||iTBgxLcr4_I|سكوات منقسم بالكابل|
cHipFlex|Cable hip flexion march|Strap on the foot, drive the knee above the hip.|hipf|cable|1||uA||ONCg73p8WgE|ثني الورك بالكابل|knee drive psoas
cLegCurl|Standing cable leg curl|Ankle strap, thighs level, curl the heel up.|ham|cable|1||uA||vb4nslOfhJ4|ثني الساق وقوفًا بالكابل|hamstring curl
cLegExt|Cable leg extension|Sit facing away, ankle strap, straighten the knee.|quad|cable|1||u||SAnhEcQPLJY|تمديد الساق بالكابل|
cKickHinge|Cable hip extension (bent knee)|Strap behind the knee or foot, push the heel back and up.|glute|cable|1||u||-FLW2TeREpM|مد الورك بالكابل بركبة مثنية|donkey kick
cTKE|Cable terminal knee extension|Strap behind the knee, squeeze the quad straight.|quad|cable|1||u||YKxJNwC8hIA|مد الركبة النهائي بالكابل|
cCalf|Cable calf raise|Low pulley bar in hand, stand on a plate, rise tall.|calf|cable|1||||EV1vy5lDvsY|رفع السمانة بالكابل|
cTib|Cable tibialis raise|Sit, strap over the foot, pull the toes up.|tib|cable|1||uA||5Flbhonjh8Q|رفع مقدمة القدم بالكابل|dorsiflexion
lowHighChop|Low-to-high cable chop|Pull from the knee to the opposite shoulder, hips turn.|coreAR|cable|1|lb|u||Jp4uVemCjs0|تقطيع الحطب من أسفل لأعلى بالكابل|lift
halfKneelChop|Half-kneeling cable chop|Inside knee up, pull down across the body, chest tall.|coreAR|cable|1||u||qY5FUGt7LVI|تقطيع الحطب على ركبة واحدة بالكابل|
halfKneelLift|Half-kneeling cable lift|Pull up across the body, hips stay still.|coreAR|cable|1||u||p1jRVJTB9qA|رفع متقاطع على ركبة واحدة بالكابل|
cRotation|Standing cable rotation|Arms long at chest height, turn through the upper back.|coreAR|cable|1|lb|u||rk6zS3eJICY|دوران الجذع بالكابل|cable twist
pallofOH|Overhead Pallof press|Face away, press overhead, ribs stay down.|coreAE|cable|2|sh|||J_ui-MC9Dyg|ضغط بالوف فوق الرأس|
pallofKneel|Half-kneeling Pallof press|Inside knee up, press out and hold for a breath.|coreAR|cable|1||u||MoIdhnRpzL0|ضغط بالوف على ركبة واحدة|
pallofWalk|Pallof walkout|Arms locked out, step sideways away from the cable.|coreAR|cable|1||u||P8ro9WpFWyw|مشي بالوف الجانبي|
standCrunch|Standing cable crunch|Back to the stack, rope at the neck, crunch down.|coreFlex|cable|1|lb|||0OHpkLBa37c|تمرين المعدة وقوفًا بالكابل|
obliqueCrunchC|Kneeling cable oblique crunch|Rope by the head, one elbow toward the opposite knee.|coreFlex|cable|2|lb|u|obliques,abs/|l2hpuI0xb5U|تمرين الخواصر بالكابل على الركبتين|
cSideBend|Cable side bend|Handle from a low pulley, bend away and stand tall.|coreLat|cable|1|lb|u||eHHo-iZyX8M|ميل جانبي بالكابل|
cRevCrunch|Cable reverse crunch|Strap on the feet, curl the hips off the floor.|coreFlex|cable|2|lb|||90q8c12UphE|تمرين المعدة العكسي بالكابل|
cAntiHold|Cable anti-rotation hold in a split stance|Split stance, arms out, resist the pull.|coreAR|cable|1||t25u||w3UaUbxx9hk|ثبات ضد الدوران بالكابل|
declineMach|Decline machine chest press|Handles at the lower chest, press down and forward.|hpush|mach|1||MA||JKmttegRluQ|ضغط الصدر المنحدر على الجهاز|hammer strength
plateChest|Plate-loaded chest press|Shoulder blades pinned, press without locking hard.|hpush|mach|1||MA||cjd7iCtn8S0|ضغط الصدر على جهاز الأثقال|hammer strength iso-lateral
saChestM|Single-arm machine chest press|One side at a time, body stays square.|hpush|mach|1||u||TwAzg9XMhHA|ضغط الصدر بذراع واحدة على الجهاز|
machFly|Machine chest fly (straight arm)|Soft elbows, hands meet in front of the chest.|fly|mach|1||A||3hNVxu8mBR8|تفتيح الصدر على الجهاز|butterfly
vikingPress|Viking press|Stand between the arms, palms in, press up.|vpush|mach|2|sh|M||CwXvVfACyKE|ضغط الفايكنج|
plateOHP|Plate-loaded shoulder press|Back on the pad, press up, stop short of lockout.|vpush|mach|1|sh|MA||NTw8YTwP9vA|ضغط الكتف على جهاز الأثقال|hammer strength
machPulldown|Plate-loaded lat pulldown|Knees locked in, pull the handles to the shoulders.|vpull|mach|1||MA||GibwvzLfwK8|سحب علوي على جهاز الأثقال|hammer strength iso-lateral
machPullover|Machine pullover|Elbows on the pads, sweep down to the belly.|vpull|mach|1|sh|A|lats/chest,triceps|asQ5e9Bd1Gc|بول أوفر على الجهاز|nautilus
machHighRow|Machine high row|Chest on the pad, pull down and back to the ribs.|hpull|mach|1||MA|upperback,lats/biceps,reardelts|zit_EFtojoE|تجديف عالي على الجهاز|hammer strength
machLowRow|Machine low row|Chest on the pad, pull the elbows to the hips.|hpull|mach|1||MA|lats,upperback/biceps|Y_F7NlVoJqY|تجديف منخفض على الجهاز|hammer strength
saMachRow|Single-arm machine row|Reach long, pull one elbow back, chest on the pad.|hpull|mach|1||u||Y5fGGU0WuNQ|تجديف بذراع واحدة على الجهاز|
wideMachRow|Chest-supported machine row (wide grip)|Elbows out, pull to the chest, squeeze.|hpull|mach|1||A|upperback,reardelts/lats,biceps|FTwvmczf7bE|تجديف واسع على الجهاز مع دعم الصدر|
assistChin|Assisted chin-up machine|Knees on the pad, palms toward you, full range.|vpull|mach|1||A|lats,biceps/upperback|43_zAcQ66dk|عقلة بمساعدة الجهاز وقبضة معكوسة|
assistDip|Assisted dip machine|Knees on the pad, lower to elbow height, press up.|hpush|mach|1|sh|A|triceps,chest/delts|Gf35oXkB0XQ|ديبس بمساعدة الجهاز|
machCurl|Machine biceps curl|Elbows on the pad, curl through the full range.|bi|mach|1|el|A||4BYp6U1xShE|ثني البايسبس على الجهاز|
machTri|Machine triceps extension|Elbows on the pad, press to straight arms.|tri|mach|1|el|A||fwzkg88Okwo|تمديد الترايسبس على الجهاز|
machShrug|Machine shrug|Arms long, lift the shoulders, pause.|shrug|mach|1||A||kvRsD444yuk|هز الكتفين على الجهاز|
narrowLegPress|Narrow-stance leg press|Feet close and low, knees track the toes.|squat|mach|1|kn||quads/glutes|zy4HNe1TpT8|دفع الساقين بوقفة ضيقة|quad focus
wideLegPress|Wide-stance leg press|Feet wide, toes out, knees over the toes.|squat|mach|1|||glutes,adductors,quads/hams|Uv5k6cFTISo|دفع الساقين بوقفة واسعة|
horizLegPress|Horizontal leg press|Back on the pad, press without locking the knees.|squat|mach|1||MA||KE5MWdaP_0g|دفع الساقين الأفقي|seated leg press
vertLegPress|Vertical leg press|Lie under the sled, low back down, press straight up.|squat|mach|2|lb|||t52qMevcbOI|دفع الساقين العمودي|
pendulumSq|Pendulum squat|Back on the pad, sink deep, push through the whole foot.|squat|mach|2|kn|M|quads,glutes/adductors|zl4wzoh3_pM|سكوات البندول|
vSquat|V-squat machine|Shoulders under the pads, sit back and down.|squat|mach|2|kn|M||GUtOdWu5210|سكوات جهاز V|
revHack|Reverse hack squat|Face the pad, hips back, drive through the heels.|squat|mach|2|kn||glutes,quads/hams|Edyx8iwvxuY|هاك سكوات معكوس|
slHack|Single-leg hack squat|One foot in the middle, lower with control, press.|squat|mach|3|kn|u||EOytDmBIjdA|هاك سكوات بساق واحدة|
beltSqRDL|Belt squat Romanian deadlift|Belt on, hips back, long spine.|hinge|mach|2||||VbRdg8rNd80|رفعة رومانية بجهاز الحزام|
beltMarch|Belt squat march|Belt on, knees soft, march in place.|squat|mach|2||t30|quads,glutes/hipflex,abs|Jwvsy-OVDco|المشي في المكان بجهاز الحزام|
slLegExt|Single-leg leg extension|One leg, full control, squeeze the top.|quad|mach|1||uA||00oU4iadGsY|تمديد ساق واحدة على الجهاز|
slSeatCurl|Single-leg seated leg curl|One heel curls in, thigh stays down.|ham|mach|1||uA||RvWOn9bPVl8|ثني ساق واحدة جلوسًا على الجهاز|hamstring curl
slLyingCurl|Single-leg lying leg curl|Hips down, curl one heel to the glute.|ham|mach|1||uA||cgOw8GfqU4Y|ثني ساق واحدة مستلقيًا على الجهاز|hamstring curl
kneelLegCurl|Kneeling leg curl|One knee on the pad, curl the other heel.|ham|mach|1||u||gk6drFBD6p0|ثني الساق على الركبة بالجهاز|hamstring curl
gluteDrive|Glute kickback machine|Chest on the pad, push the platform back with the heel.|glute|mach|1||uA||3fBptAH0Rnw|ركلة الأرداف على الجهاز|glute drive
multiHipExt|Multi-hip machine extension|Stand tall, push the pad back with the thigh.|glute|mach|1||u||oRb4awor1Cg|مد الورك على جهاز الورك المتعدد|
multiHipFlex|Multi-hip machine hip flexion|Stand tall, drive the thigh up into the pad.|hipf|mach|1||u||afT2CkKBagk|ثني الورك على جهاز الورك المتعدد|
abdLean|Standing hip abduction machine|Stand tall, push the pad out to the side.|abd|mach|1||u||NLsyOx8H4C4|إبعاد الورك وقوفًا على الجهاز|
backExtM|Machine back extension|Hips back in the seat, extend to a straight line.|hinge|mach|1|lb||lowerback/glutes|ghntTtCTtis|مد الظهر على الجهاز|lower back
wExt45|45-degree weighted back extension|Hug a plate, squeeze the glutes, finish in a straight line.|hinge|mach|2|lb|||shrLogKYt74|مد الظهر بوزن على زاوية 45|hyperextension
sl45Ext|Single-leg back extension|One heel locked, other leg free, rise to a straight line.|hinge|mach|2|lb|u||KtuINYpcLH8|مد الظهر بساق واحدة|
ghdSitup|GHD sit-up|Reach back to parallel, snap the knees straight to rise.|coreFlex|mach|3|lb|||_2teD8zHnBw|تمرين المعدة على جهاز GHD|
ghdHold|GHD back extension hold|Hips on the pad, body level, hold.|hinge|mach|2|lb|t20|lowerback,glutes/hams|W_y_1FKoxx4|ثبات مد الظهر على جهاز GHD|sorensen
ghdHipExt|GHD hip extension|Hips free, long spine, squeeze up to level.|hinge|mach|2|lb|||U1O8rI_U1bg|مد الورك على جهاز GHD|
machCrunch|Machine crunch|Ribs toward the hips, exhale at the bottom.|coreFlex|mach|1|lb|||2lSf2F7RUAU|تمرين المعدة على الجهاز|ab machine
torsoRot|Torso rotation machine|Hips locked, turn through the ribs, light weight.|coreAR|mach|1|lb|u||L_n7rSjWzv8|دوران الجذع على الجهاز|
captainKnee|Captain's chair knee raise|Forearms on the pads, curl the knees to the chest.|coreFlex|mach|1|||abs,hipflex/obliques|KBinYfCSs6s|رفع الركبتين على كرسي الكابتن|vertical knee raise
captainLeg|Captain's chair leg raise|Legs straight, curl the pelvis up at the top.|coreFlex|mach|2|lb||abs,hipflex/obliques|M2UuuyJ2tCg|رفع الساقين على كرسي الكابتن|
tibMach|Tibialis raise machine|Heels fixed, pull the toes up, full range.|tib|mach|1||A||nbv0LWsXJHs|رفع مقدمة القدم على الجهاز|tib bar shin
slStandCalfM|Single-leg standing calf raise machine|One foot on the block, rise tall.|calf|mach|2||u||5eKVX2nNibI|رفع السمانة بساق واحدة على الجهاز|
hackCalf|Hack squat calf raise|Balls of the feet on the edge, knees almost straight.|calf|mach|1||||NRFz01Fhwtw|رفع السمانة على جهاز الهاك|
seatLatM|Seated machine lateral raise|Elbows lead, smooth arc to shoulder height.|lat|mach|1||||Tru2zvcZE7c|رفرفة جانبية جلوسًا على الجهاز|
gripMach|Plate-loaded grip machine|Squeeze the handles together, hold one second.|fore|mach|1||||2fKxKm87moQ|جهاز تقوية القبضة|
neckMach|Four-way neck machine|Light weight, push smoothly into the pad each way.|neck|mach|2|nk|||m3jLHeqEeEw|تقوية الرقبة على الجهاز|
tbarMach|Plate-loaded T-bar row machine|Chest up, pull the handles to the ribs.|hpull|mach|1|lb|MA||ZbOUxXRS42s|تجديف تي بار على الجهاز|
smBulg|Smith machine Bulgarian split squat|Back foot on a bench, drop straight down.|lunge|smith|2|kn|uMA||vVfarGiW9qI|سكوات بلغاري على جهاز سميث|
smRevLunge|Smith machine reverse lunge|Step straight back, front heel heavy.|lunge|smith|1|kn|uA||f67TocyBsNU|اندفاع خلفي على جهاز سميث|
smFront|Smith machine front squat|Bar on the front of the shoulders, elbows high, sit down.|squat|smith|2|kn|||Xwhrxa2RjsY|سكوات أمامي على جهاز سميث|
smHack|Smith machine hack squat|Feet well forward, back against the bar path, sink deep.|squat|smith|2|kn||quads,glutes/|zZj-ibOLJHs|هاك سكوات على جهاز سميث|
smSumo|Smith machine sumo squat|Wide stance, toes out, knees over the toes.|squat|smith|1||A|glutes,adductors,quads/hams|Gzf1Vn_KDGs|سكوات سومو على جهاز سميث|
smRDL|Smith machine Romanian deadlift|Hips back, bar skims the legs, long spine.|hinge|smith|1|lb|MA||Wl4tdsx2Sy8|رفعة رومانية على جهاز سميث|
smSLRDL|Smith machine B-stance Romanian deadlift|Front foot does the work, back toes for balance.|hinge|smith|2|lb|u||UaAF1wZ2nLY|رفعة رومانية بوقفة متدرجة على جهاز سميث|
smGM|Smith machine good morning|Bar on the upper back, hips back, long spine.|hinge|smith|2|lb|||KV-XS8mos_Q|تحية الصباح على جهاز سميث|
smThrust|Smith machine hip thrust|Pad on the bar, ribs down, squeeze the top.|glute|smith|1||MA||g_LQtNepgo0|دفع الورك على جهاز سميث|
smKick|Smith machine donkey kick|On all fours, push the bar up with one foot. Light weight.|glute|smith|2||u||L4jW8HwtJAQ|ركلة الأرداف على جهاز سميث|
smStepUp|Smith machine step-up|Box under the bar, whole foot, stand tall.|lunge|smith|2|kn|u||aFlUNhVZ6qI|صعود الصندوق على جهاز سميث|
smDecline|Smith machine decline press|Bar to the lower chest, press without bouncing.|hpush|smith|1|sh|||ZZZLtgOKqfk|ضغط الصدر المنحدر على جهاز سميث|
smClose|Smith machine close-grip bench press|Shoulder-width grip, elbows tucked.|tri|smith|1|sh|A|triceps,chest/delts|qMHUbGX9pIQ|ضغط ضيق على جهاز سميث|
smJM|Smith machine JM press|Bar drops toward the chin, elbows forward, press.|tri|smith|2|el|||OoIkbzrk9aY|ضغط جي إم على جهاز سميث|
smOHP|Smith machine shoulder press|Back supported, bar to the chin, press up.|vpush|smith|1|sh|MA||AgPsHjJL1-A|ضغط الكتف على جهاز سميث|
smRow|Smith machine bent-over row|Flat back, pull the bar to the belt.|hpull|smith|1|lb|M||tGGq2VZIW_M|تجديف منحني على جهاز سميث|
smInvRow|Smith machine inverted row|Bar at hip height, body straight, chest to the bar.|hpull|smith|1||A||N-n1750Fl8A|تجديف معكوس على جهاز سميث|bodyweight row
smShrug|Smith machine shrug|Arms long, shoulders up, pause.|shrug|smith|1||A||Z4fFmIB95IA|هز الكتفين على جهاز سميث|
smBehindShrug|Smith machine behind-the-back shrug|Bar behind the thighs, chest proud, lift.|shrug|smith|1||||iOfFmkBnhsE|هز الكتفين من خلف الظهر على جهاز سميث|
smUpright|Smith machine upright row|Elbows lead, stop at chest height.|lat|smith|2|sh||delts,traps/|7Ye9rPkZ3As|سحب عمودي على جهاز سميث|
smDrag|Smith machine drag curl|Drag the bar up the body, elbows back.|bi|smith|1|el|||oaaJSPML6OA|ثني البايسبس بالسحب على جهاز سميث|
smPushup|Smith machine incline push-up|Hands on the bar, body in one line.|hpush|smith|1||A||bbEaNuwyOo4|ضغط مائل على بار سميث|
smSeatCalf|Smith machine seated calf raise|Pad on the knees, full range at the ankle.|calf|smith|1||||CDFwsMRGbsI|رفع السمانة جلوسًا على جهاز سميث|
smSplit|Smith machine split squat|Both feet planted, straight down and up.|lunge|smith|1|kn|uA||4-ICLKfRg-4|سكوات منقسم على جهاز سميث|
smThrow|Smith machine bench throw|Light bar, throw and catch it under control. Use a spotter.|power|smith|3|sh||chest,triceps/delts|Cv6OuqWFmdU|رمي البار على جهاز سميث|
kbClean|Kettlebell clean|Hike, snap the hips, let the bell roll softly to the forearm.|power|kb|2|lb,wr|u|glutes,hams/traps,biceps,forearms|xQb9Tc3iQpI|كلين بالكيتلبل|
kbDblClean|Double kettlebell clean|Both bells through the legs, hips snap, catch in the rack.|power|kb|3|lb,wr||glutes,hams/traps,quads,forearms|P88dGPwsHV4|كلين بكيتلبلين|
kbSnatch|Kettlebell snatch|Snap the hips, pull close, punch through at the top.|power|kb|3|sh,lb|u|glutes,hams,delts/traps,upperback|Pm-b2XFeABA|سناتش بالكيتلبل|
kbDeadClean|Kettlebell dead clean|Every rep starts from the floor, straight up to the rack.|power|kb|2|lb,wr|u|glutes,hams,quads/biceps,traps|_9R_BW2twBA|كلين من الأرض بالكيتلبل|
kbCleanPress|Kettlebell clean and press|Clean to the rack, pause, press overhead.|power|kb|2|sh,lb|u|glutes,hams,delts/triceps,abs|nZFST7k5aDA|كلين ثم ضغط بالكيتلبل|
kbSaSwing|Single-arm kettlebell swing|Hips snap, shoulder packed, do not let the body turn.|hinge|kb|2|lb|u||jesE6RCc8h0|أرجحة الكيتلبل بذراع واحدة|
kbAltSwing|Alternating kettlebell swing|Switch hands as the bell floats at chest height.|hinge|kb|2|lb|||lQqR4wzdMak|أرجحة الكيتلبل مع تبديل اليدين|hand to hand
kbAmSwing|American kettlebell swing|Hips drive the bell overhead, ribs down. Needs good shoulder range.|hinge|kb|2|lb,sh|||CBHbV9gFRZo|أرجحة الكيتلبل فوق الرأس|overhead swing crossfit
kbDblSwing|Double kettlebell swing|Wide stance, hike both bells, snap the hips.|hinge|kb|3|lb|||18WUHkyPOn4|أرجحة كيتلبلين|
kbDeadSwing|Dead-stop kettlebell swing|Park the bell in front after every rep.|hinge|kb|2|lb|||HK6HTybCRqk|أرجحة الكيتلبل مع توقف|
kbFrontSq|Double kettlebell front squat|Bells in the rack, elbows in, sit straight down.|squat|kb|2|kn|M||f-aeJaMVPjI|سكوات أمامي بكيتلبلين|
kbRackSq|Single kettlebell rack squat|One bell in the rack, stay square, sit down.|squat|kb|2||u|quads,glutes/abs,obliques|KEe67FMOriw|سكوات بكيتلبل واحد أمام الكتف|offset
kbOhSq|Kettlebell overhead squat|Bell locked out overhead, eyes forward, sit deep.|squat|kb|3|sh,kn|u|quads,glutes/delts,abs|736tyRHD7sc|سكوات والكيتلبل فوق الرأس|
kbSumoSq|Kettlebell sumo squat|Wide stance, bell between the legs, chest tall.|squat|kb|1||MA|glutes,adductors,quads/hams|2vcko1WwwR4|سكوات سومو بالكيتلبل|
kbPistol|Kettlebell pistol squat|Bell held out front, sit on one leg, stand up tall.|squat|kb|3|kn|u||3dMMJMSpFV0|سكوات بساق واحدة بالكيتلبل|
kbSumoDL|Kettlebell sumo deadlift|Wide stance, hips back, chest up, stand tall.|hinge|kb|1||MA|glutes,adductors,hams/quads,lowerback|wZldNeFIPCg|رفعة سومو بالكيتلبل|
kbRDL|Kettlebell Romanian deadlift|Hips back, bells close to the legs, long spine.|hinge|kb|1|lb|MA||nOIi6NHTOco|رفعة رومانية بالكيتلبل|
kbSLRDL|Single-leg kettlebell Romanian deadlift|Bell opposite the standing leg, hips square.|hinge|kb|2||uA||AD5XDzMJZ4E|رفعة رومانية بساق واحدة بالكيتلبل|
kbSuitDL|Suitcase deadlift|One bell beside the foot, stand up without leaning.|hinge|kb|1|lb|u|glutes,hams,obliques/quads,forearms|MbBL_vqfF2g|رفعة الحقيبة|single-arm
kbSplitSq|Kettlebell split squat|Bell at the chest or side, straight down and up.|lunge|kb|1|kn|uA||fxdTsCueKnM|سكوات منقسم بالكيتلبل|
kbRevLunge|Kettlebell reverse lunge|Bell in the rack, step back, front heel heavy.|lunge|kb|1|kn|uA||wRHPCZU_-lo|اندفاع خلفي بالكيتلبل|
kbLungePass|Lunge pass-through|Lunge and hand the bell under the front leg.|lunge|kb|2|kn|u|quads,glutes/abs,forearms|ewVmUrNMsZM|اندفاع مع تمرير الكيتلبل|
kbLatLunge|Kettlebell lateral lunge|Bell at the chest, sit into one hip.|lunge|kb|1|kn,gr|u|adductors,glutes,quads/|mwmbAUT6XTM|اندفاع جانبي بالكيتلبل|
kbStepUp|Kettlebell step-up|Bells by the sides, whole foot on the box.|lunge|kb|1|kn|u||I-qdNU05nEk|صعود الصندوق بالكيتلبل|
kbSkater|Kettlebell skater squat|Arms forward with a light bell, back knee toward the floor.|lunge|kb|3|kn|u||ngqWOv1P3-s|سكوات المتزلج بالكيتلبل|
kbThrust|Kettlebell hip thrust|Bell on the hips, shoulders on a bench, squeeze.|glute|kb|1||A||ACCNnad-LJ4|دفع الورك بالكيتلبل|
kbPushPress|Kettlebell push press|Small dip, drive the bell from the rack.|power|kb|2|sh|u|delts,triceps/quads,glutes|DCShgR-3ZC8|ضغط بدفع الساقين بالكيتلبل|
kbJerk|Kettlebell jerk|Dip, drive, drop under, lock out, stand.|power|kb|3|sh,kn|u|delts,quads,glutes/triceps|U-B99vjx8Fs|جيرك بالكيتلبل|
kbLongCycle|Kettlebell clean and jerk (long cycle)|Clean, settle in the rack, jerk, repeat with steady breathing.|cardio|kb|3|sh,lb|||pst8YbOpbBI|كلين آند جيرك بالكيتلبل|long cycle
kbDblPress|Double kettlebell press|Both bells from the rack, ribs down, lock out.|vpush|kb|3|sh|M||1QKo839I_ls|ضغط الكتف بكيتلبلين|
kbZPress|Kettlebell Z press|Sit tall on the floor, press without leaning back.|vpush|kb|3|sh,lb|u||0AQYHDDAqs4|ضغط زد بالكيتلبل|
kbHalfKneel|Half-kneeling kettlebell press|One knee down, glute tight, press by the ear.|vpush|kb|2|sh|u|delts,triceps/abs|wJIUcHWCLLA|ضغط الكيتلبل على ركبة واحدة|
kbBottomsUp|Bottoms-up kettlebell press|Bell upside down, crush the grip, press in a straight line.|vpush|kb|3|sh,wr|u|delts,forearms/triceps,reardelts|RTFVbMQCEOg|ضغط الكيتلبل المقلوب|
kbFloorPress|Kettlebell floor press|Upper arm touches the floor, wrist straight, press.|hpush|kb|1||MA||5pvbYS5Sr0k|ضغط من الأرض بالكيتلبل|
kbChestPress|Kettlebell bench press|Bells rest on the forearms, press up over the shoulders.|hpush|kb|2|wr|||GgWbTywTN24|ضغط الصدر بالكيتلبل|
kbPushup|Kettlebell deficit push-up|Hands on the handles, sink a little deeper.|hpush|kb|2|wr,sh|||n89G-ONZq-Y|ضغط عميق على الكيتلبل|
kbSaRow|Single-arm kettlebell row|Staggered stance, flat back, pull to the hip.|hpull|kb|1||uMA||F_X-hdggTRQ|تجديف بذراع واحدة بالكيتلبل|
kbRenegade|Kettlebell renegade row|Plank on the bells, row one, push the other down.|hpull|kb|3|wr,sh|u|upperback,lats,abs/obliques|DlceZk6iDuc|تجديف بوضع البلانك بالكيتلبل|
kbHighPull|Kettlebell high pull|Hips snap, elbow high and back at chest level.|power|kb|2|sh,lb||glutes,hams,traps/delts,upperback|Y2MHs_TsvV4|سحب عالي بالكيتلبل|
kbSumoHigh|Kettlebell sumo high pull|Wide stance, stand fast, elbows high.|power|kb|2|sh,lb||glutes,adductors,traps/delts,hams|sq7wIKnGBKw|سحب عالي بوقفة سومو بالكيتلبل|
kbThruster|Kettlebell thruster|Front squat straight into an overhead press.|power|kb|2|sh,kn||quads,glutes,delts/triceps|2qRbPR72N4Y|ثراستر بالكيتلبل|
kbWindmill|Kettlebell windmill|Bell overhead, eyes on it, hips slide out, reach to the foot.|coreLat|kb|3|sh,lb|u|obliques,delts/hams,glutes|EZWHnzAjctU|الطاحونة بالكيتلبل|
kbHalo|Kettlebell halo|Circle the bell around the head, ribs still.|cuff|kb|1|sh||delts,reardelts/abs,traps|oFQZBmscesE|هالة الكيتلبل|
kbArmbar|Kettlebell arm bar|Bell straight up, roll onto the side, let the chest open.|cuff|kb|2|sh|u|reardelts,upperback/chest,obliques|xTY6_cWghIw|تثبيت الكتف بالكيتلبل على الجانب|
kbFig8|Kettlebell figure 8|Quarter squat, pass the bell around and between the legs.|coreAR|kb|2|lb||obliques,abs/glutes,forearms|vkHZ5JvFFwM|رقم 8 بالكيتلبل|
kbAround|Kettlebell around the body pass|Stand tall, circle the bell around the waist.|coreAR|kb|1|||obliques,abs/forearms|0rYzkYcfHXQ|تمرير الكيتلبل حول الجسم|slingshot
kbRussian|Kettlebell Russian twist|Lean back, long spine, turn the ribs side to side.|coreAR|kb|2|lb|||omwYYlUtRgw|التواء روسي بالكيتلبل|
kbSitPress|Kettlebell sit-up to press|Sit up with the bell, finish with a press.|coreFlex|kb|2|lb,sh|||l-6lvHxcg6M|تمرين المعدة مع ضغط الكيتلبل|
kbDeadBug|Kettlebell dead bug|Hold the bell over the chest, legs reach one at a time.|coreAE|kb|1||u||UJR1MVqcxL8|الحشرة الميتة بالكيتلبل|
kbDrag|Plank kettlebell drag|High plank, pull the bell across, hips still.|coreAR|kb|2|wr|u||Vk3qLh6QywM|سحب الكيتلبل من وضع البلانك|
kbFarmer|Kettlebell farmer carry|Heavy bells, shoulders down, short quick steps.|carry|kb|1||t40||WO5Iex8b3Pw|حمل المزارع بالكيتلبل|farmer walk
kbSuitcase|Kettlebell suitcase carry|One bell, stand tall, do not lean.|carry|kb|1||t30u|obliques,forearms/abs,traps,glutes|dRbHULlxBLI|حمل الحقيبة بالكيتلبل|
kbOhCarry|Kettlebell overhead carry|Arm locked, biceps by the ear, slow steps.|carry|kb|2|sh|t30u|delts,abs/traps,obliques|_gImSAQYVlQ|حمل الكيتلبل فوق الرأس مع المشي|waiter walk
kbBottomCarry|Bottoms-up kettlebell carry|Bell upside down at shoulder height, walk tall.|carry|kb|2|wr|t20u|forearms,reardelts/delts,abs|sMYr64mw0zM|حمل الكيتلبل المقلوب مع المشي|
kbDblRack|Double kettlebell front-rack carry|Bells at the chest, ribs down, breathe behind the brace.|carry|kb|2||t30|abs,upperback/delts,glutes|z2ts2hQAAM8|حمل كيتلبلين أمام الصدر مع المشي|
kbOhExt|Kettlebell overhead triceps extension|Hold the horns, elbows by the ears, extend.|tri|kb|1|el,sh|||3ssLXEo47SE|تمديد الترايسبس فوق الرأس بالكيتلبل|
kbCurl|Kettlebell curl|Hold the horns or handle, elbows still, curl.|bi|kb|1|wr|A||Wf6z8kvsj5c|ثني البايسبس بالكيتلبل|
kbHipFlex|Kettlebell standing hip flexion|Foot through the handle, lift the knee above the hip.|hipf|kb|1||u||evRFsSI4Ouw|ثني الورك بالكيتلبل|psoas march
kbBentPress|Bent press|Lean away under the bell until the arm is straight, then stand.|coreLat|kb|3|sh,lb|u|obliques,delts/hams,glutes|3G9QIGJWd8o|الضغط المنحني بالكيتلبل|
kbHangSnatchHalf|Kettlebell half snatch|Snatch up, lower to the rack, then swing again.|power|kb|3|sh,lb|u|glutes,hams,delts/traps|iVaFwCBP1GM|نصف سناتش بالكيتلبل|
widePU|Wide push-up|Hands a palm wider than the shoulders, body in one line.|hpush|bw|1|wr,sh|||skWcxqxh2qw|ضغط بيدين واسعتين|
closePUf|Close-grip push-up|Hands under the chest, elbows brush the ribs.|hpush|bw|1|wr|A|triceps,chest/delts|zWWqJZzn2Xg|ضغط بيدين ضيقتين|
pausePU|Pause push-up|Stop an inch off the floor for two seconds, press.|hpush|bw|1|wr|||SLlPvSR9k9Q|ضغط مع توقف|
handRelPU|Hand-release push-up|Chest to the floor, lift the hands, press up in one piece.|hpush|bw|1|wr|A||Lgl8YKTzy54|ضغط مع رفع اليدين|
spiderPU|Spiderman push-up|Bring one knee to the elbow as you lower.|hpush|bw|2|wr|u|chest,triceps/obliques,hipflex|o7hoH-AsAqs|ضغط سبايدرمان|
tPU|Push-up to T rotation|Press up, turn the chest open, reach to the ceiling.|hpush|bw|2|wr,sh|u|chest,triceps/obliques,delts|SDR_4m-_vK8|ضغط مع دوران|
hinduPU|Hindu push-up|Swoop from an upside-down V to an open chest.|hpush|bw|2|wr,sh,lb||chest,delts,triceps/abs|ZyM5nnYs6io|الضغط الهندي|
diveBomber|Dive-bomber push-up|Swoop down and forward, then reverse the same path.|hpush|bw|3|wr,sh||chest,delts,triceps/|TMiyR8qZGTI|ضغط الغطس|
staggerPU|Staggered push-up|One hand forward, one back, body square.|hpush|bw|2|wr|u||vtsdhPH7mdY|ضغط بيدين متفاوتتين|
oneArmPU|One-arm push-up|Feet wide, free hand on the back, hips level.|hpush|bw|3|wr,sh,el|u|chest,triceps/abs,delts|6bXV576zK08|ضغط بيد واحدة|
clapPU|Clap push-up|Push off hard, clap, land with soft elbows.|power|bw|3|wr,sh,el||chest,triceps/delts|Wu6xhEcXhvA|ضغط مع تصفيق|plyo plyometric push-up
typewriterPU|Typewriter push-up|Stay low and slide the chest from hand to hand.|hpush|bw|3|wr,sh|||N2wleBypOu4|ضغط الآلة الكاتبة|
deficitPU|Deficit push-up|Hands on blocks, let the chest sink below them.|hpush|bw|2|wr,sh|||IlhtYyNkdNs|ضغط عميق على مرتفع|
bandPU|Banded push-up|Band across the back, press hard at the top.|hpush|band|2|wr|MA||dGYUa6Ekwqs|ضغط مع شريط مطاطي|
weightedPU|Weighted push-up|Plate on the upper back, body in one line.|hpush|plate|2|wr|M||32AU7C6tJBA|ضغط بوزن إضافي|
commandoPlank|Plank up-downs|Forearm plank to high plank, one arm at a time, hips still.|coreAE|bw|2|wr,sh||abs,triceps/delts,obliques|KOCWCvuSqjU|بلانك صعود ونزول|commando plank
elevPike|Elevated pike push-up|Feet on a box, hips high, head toward the floor.|vpush|bw|3|sh,wr|||mZuxwcJPIwk|ضغط بايك مع رفع القدمين|
hspu|Wall handstand push-up|Head touches down softly, press to straight arms.|vpush|bw|3|sh,wr,nk|||0wDEO6shVjc|ضغط الوقوف على اليدين على الجدار|HSPU
hsHold|Freestanding handstand|Push tall, steer with the fingers, ribs in.|vpush|bw|3|sh,wr|t15|delts,traps/abs,triceps|A6DaVyqWsV4|الوقوف على اليدين|
wallWalk|Wall walk|Walk the feet up the wall as the hands step in.|vpush|bw|3|sh,wr||delts,triceps/abs,traps|tr0HBxfyOP8|المشي على الجدار|
chestDips|Chest dips|Lean forward, elbows out a little, sink and press.|hpush|bar|2|sh,el|||5k7Atrwsty0|ديبس للصدر|
wDips|Weighted dips|Weight on a belt, slight lean, full press at the top.|hpush|bar|3|sh,el|wM||8X7D8YliXOw|ديبس بوزن إضافي|
negDips|Negative dips|Jump to the top, lower for four seconds.|hpush|bar|2|sh,el|||0_2cB_phPLw|ديبس سلبي|eccentric
straightDip|Straight-bar dip|Bar at the hips, lean over it, press up.|hpush|bar|3|sh,el|||6550Hm6j6CQ|ديبس على البار المستقيم|
wPullup|Weighted pull-up|Weight on a belt, full hang, chest to the bar.|vpull|bar|3|sh,el|wM||B8FRDazJFNs|عقلة بوزن إضافي|
wChinup|Weighted chin-up|Weight on a belt, palms toward you, chin over the bar.|vpull|bar|3|el|wM||1C272Ws8WwU|عقلة بقبضة معكوسة ووزن إضافي|
neutralPull|Neutral-grip pull-up|Palms face each other, elbows to the ribs.|vpull|bar|3||||Ai4S1uzMP7A|عقلة بقبضة محايدة|hammer grip
widePull|Wide-grip pull-up|Hands wide, chest up, pull the elbows down.|vpull|bar|3|sh,el|||GLbn1tdYeo8|عقلة بقبضة واسعة|
ctbPull|Chest-to-bar pull-up|Pull until the collarbones touch the bar.|vpull|bar|3|sh,el|||HdYb6S26gKM|عقلة حتى ملامسة الصدر|
commandoPull|Commando pull-up|Stand side-on, hands one behind the other, switch sides of the bar.|vpull|bar|3|el|||Oxdrg8GlGxs|عقلة الكوماندوز|
towelPull|Towel pull-up|Grip two towels over the bar, pull up.|vpull|bar|3|el|||h4ikT5OQEK8|عقلة بالمنشفة|
typewriterPull|Typewriter pull-up|Chin over the bar, travel from hand to hand.|vpull|bar|3|sh,el|||lSLqnl9I1-w|عقلة الآلة الكاتبة|
lsitPull|L-sit pull-up|Legs straight in front, pull without swinging.|vpull|bar|3|sh,el||lats,abs/biceps,hipflex|1uzAbJYs_YI|عقلة بوضعية L|
kipPull|Kipping pull-up|Hollow to arch swing, drive the hips, pull late.|cardio|bar|3|sh||lats,abs/biceps,upperback|APcEVQ30xac|عقلة كيبينج|crossfit
muscleUp|Bar muscle-up|Pull high and fast, turn the chest over, press out.|vpull|bar|3|sh,el,wr||lats,chest,triceps/biceps,abs|_Mh2U0e0sMU|ماسل أب على البار|
jumpPull|Jumping pull-up|Use the legs just enough to get the chin over the bar.|vpull|bar|1|||lats/biceps,quads|ORczxplVE7w|عقلة مع قفز|
aussiePull|Australian pull-up (underhand)|Body straight under a low bar, palms toward you, chest up to it.|hpull|bar|1||||p0yUf3Vn7A0|عقلة أسترالية بقبضة معكوسة|inverted row
tableRow|Table row|Lie under a sturdy table, grip the edge, pull the chest up.|hpull|bw|1||||HkOnR8WpmBY|تجديف تحت الطاولة|home
frontLeverTuck|Tuck front lever hold|Arms straight, knees tucked, back level with the floor.|vpull|bar|3|sh,el|t10|lats,abs/upperback|gzIPpyvxWQ0|فرونت ليفر بركبتين مضمومتين|
frontLeverRaise|Front lever raise|Arms straight, lift the body level as one piece.|vpull|bar|3|sh,el||lats,abs/upperback|PjbzBSZXcIo|رفع الفرونت ليفر|
backLever|Back lever hold|Arms straight, face down, body level.|vpull|bar|3|sh,el|t10|lats,chest/biceps,abs|2SOWwPTr4es|باك ليفر|
humanFlag|Human flag (tuck)|Top hand pulls, bottom hand pushes, knees tucked.|coreLat|bar|3|sh,wr|t8u|obliques,lats/delts|lkVVn4R77vA|العلم البشري بركبتين مضمومتين|
plancheTuck|Tuck planche hold|Arms locked, lean far forward, knees to the chest.|hpush|bw|3|sh,wr,el|t10|delts,chest/abs,triceps|d9dYVtWSGj8|بلانش بركبتين مضمومتين|
plancheLean|Planche lean|High plank, lean the shoulders past the hands, hold.|hpush|bw|2|sh,wr|t20|delts,chest/abs|3MzSVM-yEI0|ميل البلانش|
elbowLever|Elbow lever|Elbows into the belly, lean until the feet lift.|coreAE|bw|3|wr,el|t10|abs,delts/forearms|yJqW3Xh253E|توازن المرفقين|
skinCat|Skin the cat|Hang, roll the feet back and through, reverse with control.|vpull|bar|3|sh,el||lats,delts/abs|2UI9d7D2CV8|سكين ذا كات|german hang
frogStand|Frog stand|Knees on the elbows, lean forward until the feet float.|vpush|bw|2|wr|t15|delts,triceps/abs|fCc9UB0LuHk|وقفة الضفدع|
pistol|Pistol squat|Free leg straight, sit all the way down, stand tall.|squat|bw|3|kn,an|u||jUQzp0KWgQY|سكوات بساق واحدة|single-leg squat
shrimp|Shrimp squat|Hold the back foot, drop the knee straight down.|squat|bw|3|kn|u||AEVjjU0pVV8|سكوات الروبيان|
sumoBw|Bodyweight sumo squat|Wide stance, toes out, knees over the toes.|squat|bw|1||A|glutes,adductors,quads/|SZ6cLnBVwNM|سكوات سومو بوزن الجسم|
pulseSq|Squat pulses|Stay low and move a few inches up and down.|squat|bw|1|kn|t30||Invzype50YI|سكوات نبضي|
prisonSq|Prisoner squat|Hands behind the head, elbows wide, chest tall.|squat|bw|1||A|quads,glutes/upperback|QRaUlv4_uvs|سكوات السجين|
squatHoldIso|Isometric squat hold|Sit at parallel, chest tall, hold still.|squat|bw|1|kn|t30||xVldDFiwjv0|ثبات السكوات|
revNordic|Reverse nordic curl|Kneel tall, lean back in one line, pull up with the quads.|quad|bw|2|kn|||DyGGM5djNEM|نورديك معكوس|
bwWalkLunge|Bodyweight walking lunge|Long steps, torso tall, stand all the way up.|lunge|bw|1|kn|uMA||NEiAfilapmE|اندفاع بالمشي بوزن الجسم|
pulseLunge|Pulse lunge|Stay in the low part of the lunge, small moves.|lunge|bw|1|kn|u||If9D-OysGSo|اندفاع نبضي|
bwBulgarian|Bodyweight Bulgarian split squat|Back foot on a chair or bench, drop straight down.|lunge|bw|1|kn|uMA||lG3MsPmEQQk|سكوات بلغاري بوزن الجسم|
bwSkaterFree|Skater lunge|Step behind and across, touch the floor, switch sides.|lunge|bw|1|kn|u|glutes,quads/adductors|CUW_kea_6G0|اندفاع المتزلج|
atgSplit|ATG split squat|Front knee far over the toes, hamstring covers the calf.|lunge|bw|2|kn|u|quads,glutes/hipflex,calves|hCMlNxbQeIw|سكوات منقسم عميق للركبة|knees over toes
bulgIso|Split squat hold|Back knee an inch off the floor, hold.|lunge|bw|1|kn|t30u||zoq3_Evm0Uk|ثبات السكوات المنقسم|isometric
bwCossackHold|Lateral lunge slide|One foot on a towel, slide it out as you sit.|lunge|bw|2|kn,gr|u|adductors,glutes/quads|Idu3GbuzU-g|اندفاع جانبي انزلاقي|slider
sliderCurl|Sliding leg curl|Heels on towels, hips up, slide out and pull in.|ham|bw|2||A||0zCjuSI1IQI|ثني الساقين الانزلاقي|hamstring slider
slSliderCurl|Single-leg sliding leg curl|One heel slides, hips stay level.|ham|bw|3||u||DRceLY_h_gY|ثني ساق واحدة الانزلاقي|hamstring slider
hamWalkout|Hamstring walkout|Bridge up, walk the heels away in small steps and back.|ham|bw|1||A|hams,glutes/|-hOjIXN79zI|مشي الجسر للعضلة الخلفية|
slHamBridge|Long-lever hamstring bridge|Heels far away on a bench, hips up, hold the top.|ham|bw|2||||0XHIttod0xQ|جسر العضلة الخلفية الطويل|
frogPump|Frog pump|Soles together, knees wide, squeeze fast at the top.|glute|bw|1||A||5b4TonBLVgM|ضخ الضفدع|
donkeyKick|Donkey kick|On all fours, push one heel to the ceiling, back flat.|glute|bw|1||uA||YoOlLusFMYU|ركلة الأرداف الخلفية|glute kickback quadruped hip extension
rainbowKick|Rainbow kick|On all fours, draw an arc from side to side with a long leg.|glute|bw|1||u||UhJr2eV0DlY|ركلة قوس قزح|
feetElevBridge|Feet-elevated glute bridge|Heels on a bench, drive the hips up.|glute|bw|1||A||NVLtUrmHavk|جسر الأرداف مع رفع القدمين|
revPlank|Reverse plank|Hands behind you, hips high, chest open.|glute|bw|1|wr,sh|t30|glutes,hams/reardelts,triceps|2IvtoSnZa1Y|بلانك معكوس|
superman|Superman|Face down, lift the arms and legs, squeeze the glutes.|hinge|bw|1|lb||lowerback,glutes/upperback|nuKDHrBlpFs|سوبرمان|back extension
supermanHold|Superman hold|Lift and hold, neck long.|hinge|bw|1|lb|t20|lowerback,glutes/upperback|VD6ma6oe4ZA|ثبات سوبرمان|
aquaman|Swimmers|Face down, flutter opposite arm and leg.|hinge|bw|1|lb|t30|lowerback,glutes/reardelts,upperback|zauTEhTdN0I|تمرين السباحة على الأرض|
revSnow|Reverse snow angel|Face down, sweep the arms from overhead to the hips.|rear|bw|1|||reardelts,upperback/lowerback|gsGmdmizuow|ملاك الثلج المعكوس|
sideLyingClamLong|Side-lying leg circles|Top leg long, draw small circles.|abd|bw|1||u||j2BhQzJiPTw|دوائر الساق على الجانب|
sidePlankAbd|Side plank with leg lift|Hips high, lift the top leg.|abd|bw|2|sh|u|glutes,obliques/|U3nsIKtE4OM|بلانك جانبي مع رفع الساق|
sideAdd|Side-lying hip adduction|Lift the bottom leg, top foot on the floor in front.|add|bw|1||uA||yt6wtJqNr7E|تقريب الورك على الجانب|inner thigh
adSqueeze|Adductor squeeze (ball or pillow)|Knees bent, squeeze the ball, breathe.|add|bw|1||t20||KJGOV3Q86Ck|ضغط الكرة بين الركبتين|groin
copenFull|Copenhagen plank (full)|Foot on the bench, lift the hips, legs long.|add|bw|3||t20u||td7nvUj7sok|بلانك كوبنهاجن كامل|
copenRaise|Copenhagen adduction raise|From the side plank, lower and lift the hips.|add|bw|3||u||u0l7inwy12E|رفع كوبنهاجن للفخذ الداخلي|
bwCalf2|Double-leg calf raise|Rise tall on both feet, full range.|calf|bw|1||A||fN_4t6aivp4|رفع السمانة بالقدمين|
bentCalf|Bent-knee calf raise|Knees bent the whole time, heels up high.|calf|bw|1||A||IdPEqTS6QUc|رفع السمانة بركبة مثنية|soleus
calfIso|Single-leg calf raise hold|Rise on one foot, hold the top.|calf|bw|1||t30u||7Udb4E3Uks8|ثبات رفع السمانة|isometric achilles
eccCalf|Eccentric heel drop|Up on two feet, lower on one for three seconds.|calf|bw|1||u||voogAkkVDbA|نزول الكعب البطيء|alfredson achilles
tibIso|Wall tibialis hold|Back on the wall, toes up, hold.|tib|bw|1||t30||shOpkG0iR1U|ثبات رفع مقدمة القدم|shin
shortFoot|Short foot|Draw the ball of the foot toward the heel without curling the toes.|tib|bw|1||t30u|calves/shins|ctIgRn8QJBc|القدم القصيرة|arch foot core
toeYoga|Toe yoga|Lift the big toe alone, then the other four.|tib|bw|1||u|shins/calves|kpmLl5HkPk4|يوغا أصابع القدم|foot
towelScrunch|Towel scrunch|Pull a towel toward you with the toes.|tib|bw|1||t30u|calves/shins|dfIjRy_q8Ig|طي المنشفة بالقدم|foot arch
crunch|Crunch|Ribs toward the hips, chin off the chest, low back down.|coreFlex|bw|1|nk|||C4KiVIN1Q9Y|تمرين المعدة (كرنش)|
situp|Sit-up|Feet down, curl up one bone at a time.|coreFlex|bw|1|lb|||aBP3x1N4Kjw|تمرين المعدة الكامل|
butterflySitup|Butterfly sit-up|Soles together, knees wide, touch the floor overhead then the feet.|coreFlex|bw|1|lb|||ZY1j46ozHHU|تمرين المعدة بوضع الفراشة|crossfit
declineSitup|Decline sit-up|Feet locked on a decline bench, curl up with control.|coreFlex|bench|2|lb|||VskONDfPW3E|تمرين المعدة على بنش منحدر|
wSitup|Weighted sit-up|Plate at the chest, curl up, lower with control.|coreFlex|plate|2|lb|||BmJNALuQC74|تمرين المعدة بوزن إضافي|
toeTouchCrunch|Toe-touch crunch|Legs straight up, reach for the toes.|coreFlex|bw|1|lb|||WShPlCySyfk|تمرين المعدة مع لمس القدمين|
heelTouch|Heel touches|Knees bent, slide from side to side to each heel.|coreFlex|bw|1|||obliques,abs/|i-BBrCVNT9A|لمس الكعبين|
obliqueCrunch|Side-lying oblique crunch|Lie on one side, lift the ribs toward the hip.|coreFlex|bw|1|lb|u|obliques/abs|wmTw8cQUT74|تمرين الخواصر على الجانب|
crossCrunch|Cross-body crunch|One ankle on the knee, opposite elbow across.|coreFlex|bw|1|lb|u|obliques,abs/|ebeoMxrfBck|تمرين المعدة المتقاطع|
flutter|Flutter kicks|Low back down, small quick kicks.|coreFlex|bw|1|lb|t30|abs,hipflex/|Cz6iXfmgtiw|ركلات الرفرفة|
scissorKick|Scissor kicks|Low back down, cross the legs over and under.|coreFlex|bw|1|lb|t30|abs,hipflex/adductors|2WDv-G0cLbY|ركلات المقص|
jackknife|Single-leg V-up|One leg and the opposite hand meet over the hips.|coreFlex|bw|1|lb|u||-I82Pt7ICUQ|تمرين V بساق واحدة|
tuckUp|Tuck-up|From a long hollow, tuck the knees to the chest.|coreFlex|bw|1|lb|||2TCR5886iVI|ضم الركبتين للصدر من الاستلقاء|
hollowRock|Hollow rock|Keep the hollow shape and rock from hips to shoulders.|coreAE|bw|2|lb|t20||2TsgOdIKwyQ|هزة الجسم المجوف|
bearTap|Bear plank shoulder taps|Knees an inch up, tap the opposite shoulder.|coreAR|bw|1|wr|u||DrGqBhJ-vfA|لمس الكتف من وضع الدب|
highPlank|High plank|Hands under the shoulders, ribs in, legs tight.|coreAE|bw|1|wr|t30||sborHLsNPF8|بلانك على اليدين|straight-arm
plankJack|Plank jacks|Forearm or high plank, feet jump out and in.|cardio|bw|1|wr|t30|abs,delts/calves,glutes|kjvqHqVvUME|قفز القدمين من وضع البلانك|
plankReach|Plank with arm reach|Reach one arm forward, hips stay level.|coreAR|bw|2|sh|u||BeS2FB96HhI|بلانك مع مد الذراع|
plankLeg|Plank with leg lift|Lift one foot, hips stay level.|coreAE|bw|1||u|abs,glutes/|s_8PheAKUYk|بلانك مع رفع الساق|
bodySaw|Body saw|Forearm plank, feet on towels, slide back and forth.|coreAE|bw|3|lb,sh|||x0TVYi-ygNo|منشار الجسم|slider
longPlank|Long-lever plank|Elbows forward of the shoulders, squeeze everything.|coreAE|bw|2|lb,sh|t20||OQV15N2quLo|بلانك طويل الذراع|
sidePlankDip|Side plank hip dips|Drop the hip, lift it high again.|coreLat|bw|2|sh|u||WVX-yDxt0IU|بلانك جانبي مع إنزال الورك|
sidePlankRot|Side plank reach-through|Thread the top arm under, then open up.|coreLat|bw|2|sh|u||46hHgDE1Z80|بلانك جانبي مع تمرير الذراع|
sideStar|Star side plank|Top arm and leg lifted, body long.|coreLat|bw|3|sh|t20u|obliques,glutes/abs|_aG33nGLe9Q|بلانك جانبي على شكل نجمة|
plankTwist|Plank hip twist|Forearm plank, rotate the hips side to side.|coreAR|bw|1|lb|||kMZIUcLI0bM|بلانك مع لف الورك|
plankKnee|Plank knee to elbow|High plank, knee toward the same elbow, switch.|coreAE|bw|1|wr|u|abs,obliques/hipflex|IC4ttf_aw4M|بلانك مع ضم الركبة للمرفق|
crossClimber|Cross-body mountain climbers|High plank, knee to the opposite elbow.|cardio|bw|1|wr|t30|abs,obliques/quads,delts|mMQVgu3dX1c|متسلق الجبال المتقاطع|
sliderPike|Slider pike|Feet on towels, pull the hips high over the hands.|coreFlex|bw|3|wr,sh||abs,delts/hipflex|PyFYPAhH4cs|بايك انزلاقي|
inchPlank|Plank walkout|Walk the hands out to a long plank and back.|coreAE|bw|2|wr,lb||abs,delts/hams|AU9X0HVJCPI|المشي باليدين إلى البلانك|
toesBar|Toes to bar|Hang, lift straight legs until the toes touch the bar.|coreFlex|bar|3|lb,sh||abs,hipflex/lats|EVzVEeyVGz4|لمس البار بالقدمين|
hangOblique|Hanging oblique knee raise|Hang, lift the knees to one side.|coreFlex|bar|2|sh|u|obliques,abs/hipflex|UBL5xMB4Pa4|رفع الركبتين الجانبي من التعلق|
hangWiper|Hanging windshield wipers|Legs up, sweep them side to side.|coreAR|bar|3|sh,lb|||xvw_r7VZ2S8|مساحات الزجاج من التعلق|
floorWiper|Lying windshield wipers|Arms wide, legs up, lower side to side.|coreAR|bw|2|lb|||FHoLcpFmFYY|مساحات الزجاج على الأرض|
dragonFlag|Dragon flag|Hold a bench behind the head, lower the body as one piece.|coreAE|bench|3|lb,sh|||yFiNw9EsJfI|علم التنين|
lsitRaise|Seated leg lifts (pike compression)|Sit tall, hands by the knees, lift straight legs.|hipf|bw|2||||SolP-Mi41IE|رفع الساقين جلوسًا|compression
standMarch|Standing hip flexor hold|Knee above hip height, hold without leaning back.|hipf|bw|1||t20u||mLutbwS9wlk|ثبات ثني الورك وقوفًا|psoas
psoasMarch|Banded psoas march|Lie down, band around the feet, drive one knee up.|hipf|band|1||uA||DeUzrQDgC2c|مشي ثني الورك بالشريط المطاطي|hip flexor
vacuum|Stomach vacuum|Breathe out fully, draw the belly in, hold.|coreAE|bw|1||t20||GDJKj-qyUyk|شفط المعدة|
breath9090|90/90 breathing|Feet on a wall, ribs down, long breaths out.|coreAE|bw|1||t60|abs/|GShxFkulX5w|تنفس 90/90|diaphragm
depthJump|Depth jump|Step off a low box, touch and jump up fast.|power|box|3|kn,an|||zdTwJoGuhF0|قفز العمق|plyometric
dropLand|Drop landing|Step off a low box and land silent and still.|power|box|1|kn,an|||bUoNYh6ymqs|الهبوط من الصندوق|landing plyometric
seatedBoxJump|Seated box jump|Sit, then jump to the box without rocking.|power|box|2|kn,an|||dXgfcDDRrv0|قفز الصندوق من الجلوس|plyometric
slBoxJump|Single-leg box jump|One foot takes off, land on two softly.|power|box|3|kn,an|u||zZtb8DdZ4dg|قفز الصندوق بساق واحدة|plyometric
latBoxJump|Lateral box jump|Stand side-on, jump up and land soft.|power|box|2|kn,an|u||5TRdAO6eTG8|قفز جانبي على الصندوق|plyometric
boxStepOver|Box step-over|Step up and over the box, keep a steady rhythm.|cardio|box|1|kn|t40||vs1813G1Q00|عبور الصندوق|
tuckJump|Tuck jump|Jump tall, knees up, land soft.|power|bw|3|kn,an|||YHVrLfVjgwQ|قفز مع ضم الركبتين|plyometric
splitJump|Split squat jump|Jump from a lunge, switch legs in the air.|power|bw|3|kn,an|||WEOsZnnDOP4|قفز الاندفاع|jumping lunge plyometric
vertJump|Vertical jump|Quick dip, swing the arms, jump as high as you can.|power|bw|2|kn,an|||M0x3i0Fg2o4|القفز العمودي|countermovement plyometric
squatJumpPause|Pause squat jump|Hold the bottom for two seconds, then jump.|power|bw|2|kn,an|||5knssmX5Y4M|سكوات مع توقف ثم قفز|plyometric
starJump|Star jump|Jump and open the arms and legs wide, land soft.|cardio|bw|2|kn,an|||OGx-9nzsr_E|قفز النجمة|
skaterJump|Skater jumps|Leap side to side, land on one foot, swing the arms.|cardio|bw|2|kn,an|t30|glutes,quads/adductors,calves|IkGOdk2VDJw|قفز المتزلج|plyometric speed skater
hurdleHop|Hurdle hops|Short ground contact, knees up, keep a rhythm.|power|hurdle|3|kn,an|||MUtQK-H0dBM|قفز الحواجز|plyometric
tripleJump|Triple broad jump|Three long jumps in a row, stick the last one.|power|bw|3|kn,an|||K6waES7XCR0|ثلاث قفزات طويلة متتالية|plyometric
bounding|Bounding|Long springy strides, drive the knee, push the ground back.|power|bw|3|kn,an,hm|t15||wnzEdnFg4zs|الوثب المتتابع|plyometric sprint
aSkip|A-skip|Tall posture, knee up, foot strikes under the hip.|cardio|bw|1|an|t20|hipflex,calves/quads,glutes|vMkMAA_bV9Y|تمرين A للجري|sprint drill
bSkip|B-skip|Knee up, extend the leg, pull it back under you.|cardio|bw|2|an,hm|t20|hams,hipflex/calves|mHY3J2p_1bs|تمرين B للجري|sprint drill
powerSkip|Power skips|Skip for height, big arms, soft landings.|power|bw|2|an,kn|t20||1XskkIE4d1k|القفز المتبادل للارتفاع|plyometric
highKnees|High knees|Quick feet, knees to hip height, tall chest.|cardio|bw|1|kn|t30|hipflex,quads/calves,abs|IdIlyOKozx4|رفع الركبتين السريع|
buttKicks|Butt kicks|Quick heels to the glutes, tall chest.|cardio|bw|1|kn|t30|hams,calves/quads|pvkxnT09M24|ركل الكعبين للخلف|
jumpJack|Jumping jacks|Arms and feet open and close, light on the toes.|cardio|bw|1|kn,an|t40|calves,delts/adductors,glutes|yg3KQQn3QWg|قفز جاك|
sealJack|Seal jacks|Open the arms wide at chest height as the feet jump out.|cardio|bw|1|kn,an|t30|calves,chest/adductors|d-_XmP4gZ8k|قفز الفقمة|
squatJack|Squat jacks|Stay low, feet jump out and in.|cardio|bw|2|kn,an|t30|quads,glutes/adductors,calves|B-1qjxCQC8s|قفز السكوات الجانبي|
halfBurpee|Squat thrust|Hands down, jump the feet back and in, stand.|cardio|bw|1|wr|||RRwcoQwgWww|سكوات ثراست|no-jump burpee
burpeeBroad|Burpee broad jump|Chest down, jump up and forward, repeat.|cardio|bw|3|kn,wr|||pFRX31Zt8uo|بيربي مع قفز للأمام|
burpeePull|Burpee pull-up|Burpee under the bar, jump straight into a pull-up.|cardio|bar|3|sh,wr,el||lats,quads,chest/glutes,abs|90CDufGa7JU|بيربي مع عقلة|
burpeeBox|Burpee box jump-over|Burpee, jump onto or over the box, turn, repeat.|cardio|box|3|kn,wr,an|||Hgw-qCK_QZc|بيربي مع قفز الصندوق|
sprawl|Sprawl|Drop the hips to the floor, legs back, pop up.|cardio|bw|2|wr,lb|||_O5S_MMB7kI|سبرول|mma
sprint|Sprint|Build up over a few steps, tall, relaxed face, fast feet.|cardio|bw|2|hm,an|t20|hams,glutes,calves/quads,hipflex|sodKBjkpGQI|عدو سريع|running
hillSprint|Hill sprint|Lean into the hill, drive the knees, walk back down.|cardio|bw|2|hm,an|t15|glutes,quads,calves/hams|ZMHw5lBT_eA|عدو على منحدر|running
shuttleRun|Shuttle run|Sink the hips to turn, push off the outside foot.|cardio|bw|2|kn,an|t30||8xEPRtiG7yk|جري مكوكي|agility suicides
lateralShuffle|Lateral shuffle|Low hips, feet never cross, chest up.|cardio|bw|1|kn,an|t30|glutes,quads/adductors,calves|O9zzo7oiyK4|حركة جانبية سريعة|agility
carioca|Carioca|Move sideways, trail leg crosses in front then behind.|cardio|bw|1|an|t30|hipflex,glutes/obliques,calves|VFYfR5hH-dg|كاريوكا|grapevine agility
ladderIn|Agility ladder in-and-out|Two feet in, two feet out, quick and light.|cardio|ladder|1|an|t30|calves/quads,hipflex|Ym-2640lN_Y|سلم الرشاقة للداخل والخارج|speed footwork
doubleUnder|Double-unders|Jump a little higher, wrists spin the rope twice.|cardio|rope|3|an,kn|t30|calves/forearms,delts|mcpFApmH2F4|قفز الحبل المزدوج|jump rope crossfit
boxerSkip|Boxer step jump rope|Shift weight from foot to foot, loose wrists.|cardio|rope|2|an|t45|calves/forearms,delts|j6_2c6OsoI4|قفز الحبل بخطوة الملاكم|skipping
hkRope|High-knee jump rope|Drive one knee up with every turn.|cardio|rope|2|an,kn|t30|calves,hipflex/quads|pdBYeCy67GA|قفز الحبل برفع الركبتين|skipping
shadowBox|Shadow boxing|Hands up, light feet, turn the hips with each punch.|cardio|bw|1|sh|t60|delts,obliques/calves,chest|tUjqUmIbEX8|ملاكمة الظل|
heavyBag|Heavy bag rounds|Punch through the hips, hands back to the face.|cardio|bag|2|wr,sh|t60|delts,chest,obliques/triceps,calves|Vy8R-NGH9Nc|ملاكمة الكيس|boxing
crabWalk|Crab walk|Hips up, opposite hand and foot move together.|coreAE|bw|1|wr,sh|t30|glutes,triceps/abs,reardelts|jYGPvnNn2vQ|مشي السلطعون|
duckWalk|Duck walk|Stay in a deep squat and step forward.|squat|bw|2|kn|t20||vMlDHrZrSCY|مشي البطة|
lizardCrawl|Lizard crawl|Stay low, hand and opposite foot reach together.|coreAE|bw|3|wr,sh,kn|t20|abs,chest/quads,obliques|DnBzHfc8GuE|زحف السحلية|animal flow
beastReach|Beast reach|Bear position, sit back to the heels, shoot forward.|coreAE|bw|1|wr|||JqmXFUPEXwI|وصول الوحش|animal flow
sitThrough|Sit-through|Bear position, kick one leg through, chest opens.|coreAR|bw|2|wr,sh|u||cOdpjeFVtnc|تمرير الساق من وضع الدب|kick through
revBear|Backward bear crawl|Knees low, push back with the hands.|coreAE|bw|2|wr|t30||n9Hho4j5Dow|مشي الدب للخلف|
bandSquat|Banded squat|Stand on the band, hands at the shoulders, sit down, stand tall.|squat|band|1||MA||Ga4ogr-ji_s|سكوات بالشريط المطاطي|
bandFrontSq|Band-resisted goblet squat|Band under the feet and held at the chest, torso tall.|squat|band|1||A||SYiSrSnUCAs|سكوات جوبلت بالشريط المطاطي|
bandSplit|Banded split squat|Front foot on the band, handles at the shoulders.|lunge|band|1|kn|uA||GgxD1M8nWeo|سكوات منقسم بالشريط المطاطي|
bandRevLunge|Banded reverse lunge|Front foot on the band, step back, stand tall.|lunge|band|1|kn|u||V6GRqXghePs|اندفاع خلفي بالشريط المطاطي|
bandRDL|Banded Romanian deadlift|Stand on the band, hips back, squeeze to stand.|hinge|band|1||MA||jaRAR9l1e2o|رفعة رومانية بالشريط المطاطي|
bandGM|Banded good morning|Band under the feet and over the neck, hips back.|hinge|band|1|lb|A||2DgkovU1jDs|تحية الصباح بالشريط المطاطي|
bandPullThru|Band pull-through|Face away from the anchor, hips back, snap through.|hinge|band|1||A||rgYXsVfmqAE|سحب الشريط بين الساقين|
bandDLift|Band deadlift|Feet on the band, flat back, stand tall.|hinge|band|1|lb|||l7xWqgGa1xE|رفعة مميتة بالشريط المطاطي|
bandLegCurl|Banded leg curl (lying)|Band on the ankle from the front, curl the heel in.|ham|band|1||uA||g5Jmdfex1Jo|ثني الساق بالشريط المطاطي|hamstring curl
bandSeatCurl|Seated banded leg curl|Sit on a chair, pull the heel under you.|ham|band|1||u||TXmaLcaIfMU|ثني الساق جلوسًا بالشريط المطاطي|hamstring curl
bandLegExt|Banded leg extension|Band behind you on the ankle, straighten the knee.|quad|band|1||uA||XzDly6nojz4|تمديد الساق بالشريط المطاطي|
bandThrustF|Banded hip thrust|Band over the hips, shoulders on a bench, drive up.|glute|band|1||MA||4a1gjcz9nuw|دفع الورك بالشريط المطاطي|
bandKick|Banded glute kickback|Band at the ankles, push one leg back, no arching.|glute|band|1||uA||e3rJDmbpNsc|ركلة الأرداف بالشريط المطاطي|
bandFireHyd|Banded fire hydrant|All fours, band above the knees, lift the knee out.|abd|band|1||uA||t1TEcldckNQ|رفع الركبة الجانبي بالشريط المطاطي|
bandStandAbd|Banded standing hip abduction|Stand tall, press one leg out against the band.|abd|band|1||uA||Lgyuwlqst6E|إبعاد الورك وقوفًا بالشريط المطاطي|
bandSeatAbd|Seated banded hip abduction|Sit tall, band above the knees, push out and hold.|abd|band|1||A||-oIrYYJ0TX0|إبعاد الركبتين جلوسًا بالشريط المطاطي|
bandSideAbd|Banded side-lying leg raise|Band above the knees, lift the top leg slightly back.|abd|band|1||u||ryZx-tWf-qw|رفع الساق الجانبي بالشريط المطاطي|
bandStandAdd|Banded standing hip adduction|Band from the side, pull the leg across.|add|band|1||uA||9cuTxf0tVpo|تقريب الورك بالشريط المطاطي|inner thigh
bandCalf|Banded calf press|Sit, band around the foot, push the toes away.|calf|band|1||u||LGM2utZBYAs|دفع السمانة بالشريط المطاطي|ankle plantar flexion
bandTib|Banded ankle dorsiflexion|Band pulls the foot forward, draw the toes up.|tib|band|1||uA||v-cxqr5OKEk|رفع مقدمة القدم بالشريط المطاطي|shin
bandEver|Banded ankle eversion|Push the outside of the foot against the band.|tib|band|1||u|shins,calves/|fw_U2B7sfHA|دفع القدم للخارج بالشريط المطاطي|ankle sprain peroneal
bandInver|Banded ankle inversion|Pull the inside of the foot against the band.|tib|band|1||u|shins,calves/|IDSryZewm1I|دفع القدم للداخل بالشريط المطاطي|ankle
bandFly|Band chest fly|Band behind you at chest height, soft elbows, hug.|fly|band|1|sh|A||ITxBKrvF2Io|تفتيح الصدر بالشريط المطاطي|
bandInclineP|Band incline press|Anchor low behind you, press up and forward.|hpush|band|1||A||uXVy92zvKZI|ضغط علوي بالشريط المطاطي|
bandLat|Band lateral raise|Stand on the band, lead with the elbows.|lat|band|1|sh|A||I0s4mvF2LYQ|رفرفة جانبية بالشريط المطاطي|
bandFront|Band front raise|Stand on the band, raise to shoulder height.|lat|band|1|sh|||pYVlZiu2Mps|رفع أمامي بالشريط المطاطي|
bandUpright|Band upright row|Stand on the band, elbows lead to chest height.|lat|band|1|sh||delts,traps/|4engp4e6KzU|سحب عمودي بالشريط المطاطي|
bandRearFly|Band reverse fly|Band in front, open the arms wide, soft elbows.|rear|band|1||A||khiRug8rfLk|تفتيح خلفي بالشريط المطاطي|
bandIR|Band internal rotation|Elbow at the side, rotate the hand to the belly.|cuff|band|1|sh|u|delts/chest|5n10NSwfp2U|دوران داخلي للكتف بالشريط المطاطي|
bandER90|Band external rotation at 90 degrees|Elbow at shoulder height, rotate the hand back.|cuff|band|2|sh|u||IZiEnz6pPO4|دوران خارجي للكتف عند 90 درجة بالشريط المطاطي|
bandWPull|Band W pull|Elbows by the ribs, pull the band into a W.|cuff|band|1||A||MnYHHI7JR_c|سحب W بالشريط المطاطي|bilateral external rotation
bandYRaise|Band Y raise|Stand on the band, lift the arms into a Y.|cuff|band|1|sh|||xIHmoWOplNQ|رفع Y بالشريط المطاطي|lower trap
bandDiag|Band diagonal pull-apart|One hand high, one low, pull the band into a line.|rear|band|1||u||IPhvbDl--Fc|سحب الشريط القطري|
bandShrug|Band shrug|Stand on the band, lift the shoulders, pause.|shrug|band|1||A||gvC0ubD0hdQ|هز الكتفين بالشريط المطاطي|
bandBentRow|Band bent-over row|Stand on the band, hinge, pull to the ribs.|hpull|band|1|lb|MA||g5h-0NnKvYY|تجديف منحني بالشريط المطاطي|
bandSaRow|Single-arm band row|Anchor in front, pull one elbow to the hip.|hpull|band|1||uA||0_RaFyFTBjM|تجديف بذراع واحدة بالشريط المطاطي|
bandSaPull|Single-arm band pulldown|Anchor high, pull the elbow to the ribs.|vpull|band|1||uA||M9t48EpXJTQ|سحب علوي بذراع واحدة بالشريط المطاطي|
bandOhExt|Band overhead triceps extension|Anchor behind, elbows by the ears, extend.|tri|band|1|el|A||9aSpza-1vUg|تمديد الترايسبس فوق الرأس بالشريط المطاطي|
bandKickback|Band triceps kickback|Hinge over, upper arm still, straighten the elbow.|tri|band|1||u||hnu4dGNtV6A|ركلة الترايسبس بالشريط المطاطي|
bandHammer|Band hammer curl|Stand on the band, thumbs up, curl.|bi|band|1||A||iET5tjs83Vc|ثني المطرقة بالشريط المطاطي|
bandWood|Band woodchop|Anchor high, pull across the body, hips turn.|coreAR|band|1|lb|u||t7KC67oGKqg|تقطيع الحطب بالشريط المطاطي|
bandPallof|Band Pallof press|Anchor at the side, press out, resist the turn.|coreAR|band|1||uA||JEjKGg7dVVA|ضغط بالوف بالشريط المطاطي|
bandRot|Band trunk rotation|Arms long, turn away from the anchor.|coreAR|band|1|lb|u||PLjIrXrJP4Q|دوران الجذع بالشريط المطاطي|
bandCrunch|Band crunch (kneeling)|Anchor high, band by the head, ribs to the hips.|coreFlex|band|1|lb|||XSr0bH-XRfE|تمرين المعدة بالشريط المطاطي|
bandDeadBug|Band-resisted dead bug|Hold the band over the chest, legs reach one at a time.|coreAE|band|1||u||iW_CtYtzbeU|الحشرة الميتة مع شريط مطاطي|
bandThruster|Band thruster|Stand on the band, squat, then press overhead.|power|band|1|sh||quads,glutes,delts/triceps|obVE05YDLZE|ثراستر بالشريط المطاطي|
bandSprint|Band-resisted run in place|Band at the waist, lean in, drive the knees.|cardio|band|1|kn|t20|quads,hipflex,calves/glutes|ImGqKnWOP2U|جري في المكان بمقاومة الشريط|sprint
bandBroad|Band-resisted broad jump|Band at the hips from behind, jump forward, stick it.|power|band|3|kn,an|||mnVHfsGsAlw|قفز طويل بمقاومة الشريط|
trxRow|Suspension row|Body in one line, pull the chest to the handles.|hpull|trx|1||MA||n-hu-oVS32E|تجديف بحبال التعليق|TRX inverted row
trxSaRow|Single-arm suspension row|One handle, hips square, pull to the ribs.|hpull|trx|2||u||Utn9V6ycVrk|تجديف بذراع واحدة بحبال التعليق|TRX
trxPushup|Suspension push-up|Hands in the handles, body tight, lower between them.|hpush|trx|2|wr,sh|||vVVvxyLyYLQ|ضغط بحبال التعليق|TRX chest press
trxFly|Suspension chest fly|Soft elbows, open wide, hug back to the start.|fly|trx|3|sh|||vUo5PfSoUV4|تفتيح بحبال التعليق|TRX
trxT|Suspension T fly|Lean back, open the arms into a T.|rear|trx|2||||3FI4Y_VO5iQ|رفرفة T بحبال التعليق|TRX reverse fly
trxY|Suspension Y fly|Lean back, lift the arms into a Y.|cuff|trx|2|sh|||t9EdBXfwl0I|رفرفة Y بحبال التعليق|TRX
trxFace|Suspension face pull|Pull the handles to the temples, elbows high.|rear|trx|1||||VuY8unwMWrY|سحب الوجه بحبال التعليق|TRX high row
trxCurl|Suspension biceps curl|Elbows at shoulder height, curl the hands to the forehead.|bi|trx|2|el|||jVJOsA19Ugs|ثني البايسبس بحبال التعليق|TRX
trxTri|Suspension triceps extension|Lean in, bend only the elbows, extend.|tri|trx|2|el,sh|||qgVkKb7Buyk|تمديد الترايسبس بحبال التعليق|TRX
trxSquat|Suspension squat|Light hands on the straps, sit deep, stand tall.|squat|trx|1||A||q-Cqh92uI18|سكوات بحبال التعليق|TRX assisted squat
trxPistol|Suspension single-leg squat|Straps help with balance, sit on one leg.|squat|trx|2|kn|u||w00oAfp_9xM|سكوات بساق واحدة بحبال التعليق|TRX pistol
trxLunge|Suspension split squat|Back foot in the strap, drop straight down.|lunge|trx|2|kn|u||L4RYLrg1_9w|سكوات منقسم بحبال التعليق|TRX suspended lunge
trxLatLunge|Suspension lateral lunge|Hold the straps, sit wide into one hip.|lunge|trx|1|kn,gr|u|adductors,glutes,quads/|1kkCxPAmXIk|اندفاع جانبي بحبال التعليق|TRX
trxHam|Suspension hamstring curl|Heels in the straps, hips up, pull the heels in.|ham|trx|2||||3phlDL_9urY|ثني الساقين بحبال التعليق|TRX leg curl
trxBridge|Suspension hip press|Heels in the straps, drive the hips high.|glute|trx|1||||CquDPJFEGKc|جسر الأرداف بحبال التعليق|TRX glute bridge
trxPlank|Suspension plank|Feet in the straps, body long, ribs in.|coreAE|trx|2|sh|t30||gBDyQc6IfaY|بلانك بحبال التعليق|TRX
trxSidePlank|Suspension side plank|Feet in the straps, hips high.|coreLat|trx|3|sh|t20u||ZZSCWGCKWqA|بلانك جانبي بحبال التعليق|TRX
trxFallout|Suspension fallout|Arms long, lean forward from the ankles, pull back with the abs.|coreAE|trx|2|sh,lb|||3yTfWdgCmLg|تمديد الجذع بحبال التعليق|TRX rollout
trxPike|Suspension pike|Feet in the straps, lift the hips over the shoulders.|coreFlex|trx|3|wr,sh||abs,delts/hipflex|V_aQLJypLHI|بايك بحبال التعليق|TRX
trxKnee|Suspension knee tuck|Feet in the straps, pull the knees to the chest.|coreFlex|trx|2|wr||abs,hipflex/delts|WkgNKZarWCQ|ضم الركبتين بحبال التعليق|TRX
trxClimber|Suspension mountain climbers|Feet in the straps, drive one knee at a time.|cardio|trx|2|wr|t30|abs,hipflex/delts,quads|ycyDni_h5W0|متسلق الجبال بحبال التعليق|TRX
trxBody|Suspension body saw|Feet in the straps, rock back and forth from the shoulders.|coreAE|trx|3|sh,lb|||uQhi8jkLmsw|منشار الجسم بحبال التعليق|TRX
trxHinge|Suspension hip hinge|Arms long overhead, push the hips back.|hinge|trx|1|||hams,glutes/lowerback,lats|zwHmhQf89vQ|انثناء الورك بحبال التعليق|TRX
ringPU|Ring push-up|Turn the rings out a little at the top.|hpush|rings|2|sh,wr|||FRiiZRhapeU|ضغط على الحلقات|
ringDip|Ring dip|Rings close to the body, turn out at the top.|hpush|rings|3|sh,el|||EznLCDBAPIU|ديبس على الحلقات|
ringSupport|Ring support hold|Arms locked, rings turned out, body still.|tri|rings|2|sh,el|t15|triceps,delts/chest,abs|mqNWJ42bjUo|ثبات على الحلقات|
ringRow|Ring row|Body straight, let the hands turn as you pull.|hpull|rings|1||MA||6ilHUIX9zM0|تجديف على الحلقات|inverted row
ringPull|Ring pull-up|Hands turn freely, chest up between the rings.|vpull|rings|3|sh,el|||S6Z0evZYwbo|عقلة على الحلقات|
ringMU|Ring muscle-up|False grip, pull to the chest, turn over, press out.|vpull|rings|3|sh,el,wr||lats,chest,triceps/biceps,abs|j0d43yOaccc|ماسل أب على الحلقات|
ringFly|Ring fly|Soft elbows, open wide under control, squeeze back.|fly|rings|3|sh,el|||v6pWv-Cb1dE|تفتيح على الحلقات|
ringRollout|Ring rollout|From the knees, push the rings forward, ribs in.|coreAE|rings|3|sh,lb|||LMQIG45Wwd8|دحرجة البطن على الحلقات|ab fallout
ringLsit|Ring L-sit|Support on the rings, legs straight in front.|coreFlex|rings|3|sh,wr|t10|abs,hipflex/triceps|5jIVSwOfFZg|وضعية L على الحلقات|
ringCurl|Ring biceps curl|Lean back, elbows high, curl the hands to the head.|bi|rings|2|el|||6AOo5BtcqO4|ثني البايسبس على الحلقات|
ringFace|Ring face pull|Lean back, pull to the ears, elbows high.|rear|rings|2||||yQQJCh4Hs1s|سحب الوجه على الحلقات|
mbChest|Medicine ball chest pass|Step in, push from the chest, follow through.|power|mb|1|sh||chest,triceps/delts,abs|ZGl0LIMywGM|تمريرة الصدر بالكرة الطبية|wall throw
mbOverThrow|Medicine ball overhead throw|Ball behind the head, step and throw with the whole body.|power|mb|2|sh||lats,abs/triceps,delts|jh20darjLiU|رمي الكرة الطبية من فوق الرأس|soccer throw
mbScoop|Medicine ball scoop toss|Load the hips, throw forward from between the knees.|power|mb|2|lb||glutes,hams/quads,delts|woDIxfT4MXU|رمي الكرة الطبية من أسفل للأمام|
mbBackThrow|Backward overhead medicine ball throw|Squat, jump tall, throw the ball up and behind you.|power|mb|2|lb||glutes,quads,hams/delts,traps|Xhi2FoTF78U|رمي الكرة الطبية للخلف|
mbSideSlam|Medicine ball side slam|Lift overhead, turn, slam beside the foot.|power|mb|1|lb|u|obliques,abs/lats,glutes|s2ozeD6GaPQ|ضرب الكرة الطبية جانبًا|rotational slam
mbRainbow|Rainbow slam|Swing the ball over in an arc, slam each side.|power|mb|1|lb||obliques,abs/lats|xJv2zb1OuWs|ضرب الكرة الطبية بشكل قوس|
mbKneelThrow|Half-kneeling medicine ball side toss|Outside knee down, turn the chest, throw into the wall.|power|mb|1|lb|u|obliques,abs/glutes|OWQL9-3AZNQ|رمي جانبي للكرة الطبية على ركبة واحدة|rotational throw
wallBall|Wall ball|Front squat, drive up, throw to the target.|cardio|mb|2|kn,sh||quads,glutes,delts/triceps,abs|SDT1KrcO8ac|رمي الكرة على الجدار|crossfit
mbPushup|Medicine ball push-up|One hand on the ball, press, roll it across.|hpush|mb|2|wr,sh|u||xRaWFSSSCCM|ضغط على الكرة الطبية|
mbTwist|Medicine ball Russian twist|Lean back, turn the ribs, touch the ball down each side.|coreAR|mb|1|lb|||b6jj8QJAME4|التواء روسي بالكرة الطبية|
mbSitThrow|Medicine ball sit-up throw|Sit up and throw the ball to a partner or wall.|power|mb|2|lb||abs,chest/hipflex,triceps|mO1MIbE23bM|تمرين المعدة مع رمي الكرة|
mbVup|Medicine ball V-up|Pass the ball from the hands to the feet.|coreFlex|mb|2|lb|||AnlAD1xDFMQ|تمرين V بالكرة الطبية|ball pass
mbSquatPress|Medicine ball squat to press|Ball at the chest, squat, press overhead.|cardio|mb|1|kn|||pbEhbbYJbq0|سكوات مع ضغط الكرة الطبية|
mbLungeTwist|Medicine ball lunge with twist|Lunge, turn the ball over the front leg.|lunge|mb|1|kn|u|quads,glutes/obliques,abs|70XgYTJnGFU|اندفاع مع لف بالكرة الطبية|
mbClean|Medicine ball clean|Pull the ball up, drop under it into a squat.|power|mb|1|kn||glutes,quads/traps,hams|rMYDM2zd9lc|كلين بالكرة الطبية|crossfit
sbCrunch|Stability ball crunch|Low back on the ball, ribs toward the hips.|coreFlex|sb|1|||abs/obliques|uiWa19h6LUY|تمرين المعدة على كرة التوازن|swiss ball
sbRollout|Stability ball rollout|Forearms on the ball, roll forward, ribs in.|coreAE|sb|1|lb|||H7fNArfQCd8|دحرجة البطن على كرة التوازن|swiss ball ab rollout
sbStir|Stir the pot|Forearm plank on the ball, small circles.|coreAE|sb|2|sh|t20||pdsxjpnlT4Q|تحريك القدر على كرة التوازن|swiss ball
sbPike|Stability ball pike|Feet on the ball, lift the hips high.|coreFlex|sb|3|wr,sh||abs,delts/hipflex|Y27T_rH3joU|بايك على كرة التوازن|swiss ball
sbKnee|Stability ball knee tuck|Shins on the ball, pull the knees in.|coreFlex|sb|2|wr||abs,hipflex/delts|YRjT1wzxLKY|ضم الركبتين على كرة التوازن|swiss ball jackknife
sbPlank|Stability ball plank|Forearms on the ball, hold a straight line.|coreAE|sb|2|sh|t30||qjWfNG-f9JI|بلانك على كرة التوازن|swiss ball
sbDeadBug|Stability ball dead bug|Press hand and knee into the ball, reach the others.|coreAE|sb|1||u||0u-kO4NE_sM|الحشرة الميتة بكرة التوازن|swiss ball
sbPass|Stability ball pass|Pass the ball from hands to feet, low back down.|coreFlex|sb|2|lb|||asC2ay_bcf8|تمرير كرة التوازن بين اليدين والقدمين|swiss ball v-up
sbBack|Stability ball back extension|Hips on the ball, lift the chest to a straight line.|hinge|sb|1|lb||lowerback,glutes/|V9YAkJlST50|مد الظهر على كرة التوازن|swiss ball
sbWallSq|Stability ball wall squat|Ball between the back and the wall, sit down.|squat|sb|1||A||jpRAD5CiYKA|سكوات الجدار بكرة التوازن|swiss ball
sbPushup|Stability ball push-up|Hands on the ball, body tight, slow is hard enough.|hpush|sb|3|wr,sh|||KfNmC5islms|ضغط على كرة التوازن|swiss ball
sbFeetPU|Push-up with feet on a ball|Shins on the ball, body in one line.|hpush|sb|2|wr|||QM2seN_Nous|ضغط مع القدمين على كرة التوازن|swiss ball
sbDbPress|Dumbbell press on a stability ball|Upper back on the ball, hips high, press.|hpush|sb|2||||EtXFQCwStEg|ضغط بالدمبل على كرة التوازن|swiss ball
sbBridge|Glute bridge on a stability ball|Heels on the ball, lift the hips, hold.|glute|sb|1|||glutes,hams/|rpWKd8PgqIk|جسر الأرداف على كرة التوازن|swiss ball hip lift
sbSlCurl|Single-leg stability ball leg curl|Hips high, roll the ball in with one heel.|ham|sb|3||u||hejnIbt1tJE|ثني ساق واحدة على كرة التوازن|hamstring swiss ball
sbYT|Stability ball Y-T raise|Chest on the ball, lift into a Y, then a T.|rear|sb|1||||cYhwx3fSKx0|رفع Y وT على كرة التوازن|swiss ball
sbRussian|Stability ball Russian twist|Shoulders on the ball, hips high, roll side to side.|coreAR|sb|2|lb|||Z3y4q9KYxts|التواء روسي على كرة التوازن|swiss ball
bosuSquat|Bosu squat|Flat side up or dome up, stand still first, then squat.|squat|bosu|2|kn,an|||Fwhb31CT-CM|سكوات على كرة البوسو|balance
bosuBalance|Bosu single-leg balance|One foot on the dome, soft knee, steady.|abd|bosu|2|an|t30u|glutes,calves/shins,quads|WRfWHHT7IWk|توازن بساق واحدة على البوسو|ankle balance
platePress|Plate pinch press (Svend press)|Squeeze the plates together, push out, bring back.|fly|plate|1|||chest/delts|92QH6FVUc6M|ضغط سفيند بالأقراص|hex plate
plateFront|Plate front raise|Hold the plate at both sides, raise to eye level.|lat|plate|1|sh||delts/traps|7kroDlSZ3Lc|رفع أمامي بالقرص|
plateBus|Plate bus driver|Plate at chest height, turn it like a wheel.|lat|plate|1|sh||delts/forearms|eQkvcpoC6PA|قيادة الباص بالقرص|steering wheel
plateHalo|Plate halo|Circle the plate around the head, ribs still.|cuff|plate|1|sh||delts,reardelts/abs|a3swMW3pEyo|هالة بالقرص|
plateOhLunge|Plate overhead lunge|Plate locked out overhead, long steps.|lunge|plate|2|kn,sh|u|quads,glutes/delts,abs|nZYZKQBEdm8|اندفاع والقرص فوق الرأس|
plateChop|Plate woodchop|Sweep the plate from hip to opposite shoulder.|coreAR|plate|1|lb|u||pRmDiDYdKw4|تقطيع الحطب بالقرص|
plateGTO|Plate ground to overhead|Hinge, touch the plate down, drive it overhead.|cardio|plate|2|lb,sh||glutes,hams,delts/abs,quads|-aefkJxy4JY|من الأرض إلى فوق الرأس بالقرص|
platePush|Plate push|Hands on a plate on turf, hips low, drive it forward.|cardio|plate|1|wr|t20|quads,glutes,calves/abs|AMJWTV6145g|دفع القرص على الأرض|sled at home
plateCurl|Plate curl|Hold the plate by the sides, elbows still, curl.|bi|plate|1|||biceps,forearms/|iVonoaicNUM|ثني البايسبس بالقرص|
plateSitTwist|Plate Russian twist|Lean back, plate close, turn the ribs.|coreAR|plate|2|lb|||tUuxTXwZok0|التواء روسي بالقرص|
sbagClean|Sandbag clean|Hips snap, scoop the bag to the chest.|power|sand|2|lb||glutes,hams,upperback/traps,biceps|rnyZfiyGseU|كلين بكيس الرمل|
sbagShoulder|Sandbag shouldering|Lap the bag, stand fast, roll it onto a shoulder.|power|sand|3|lb|u|glutes,hams,upperback/abs,biceps|Xy7vcbN7iEk|رفع كيس الرمل على الكتف|
sbagSquat|Sandbag bear-hug squat|Hug the bag high, sit between the hips.|squat|sand|1||M|quads,glutes/upperback,abs|R1HtCQFonRo|سكوات مع حضن كيس الرمل|
sbagCarry|Sandbag bear-hug carry|Hug the bag to the chest, short steps.|carry|sand|1|lb|t40|abs,upperback/glutes,biceps|cCkTI2isjJk|حمل كيس الرمل مع المشي|
sbagLunge|Sandbag lunge|Bag on a shoulder or the chest, step long.|lunge|sand|2|kn|u||PscgNqrGQ7g|اندفاع بكيس الرمل|
sbagOver|Sandbag over shoulder toss|Lap it, stand hard, throw the bag over the shoulder.|cardio|sand|3|lb||glutes,hams,upperback/biceps,abs|bRPVFJfVN04|رمي كيس الرمل فوق الكتف|strongman
sbagRow|Sandbag bent-over row|Flat back, pull the bag to the belly.|hpull|sand|2|lb|||hnt1DO1q4fs|تجديف بكيس الرمل|
sbagDrag|Sandbag plank drag|High plank, pull the bag across under you.|coreAR|sand|2|wr|u||MyjFjru5krg|سحب كيس الرمل من البلانك|
sledSprint|Sled sprint|Light sled, lean in, drive hard for short runs.|cardio|sled|2|hm|t15|quads,glutes,calves/hams|6n3VWBYEZeY|عدو مع الزلاجة|prowler
sledHarness|Forward sled drag|Belt or harness on, lean in, march forward.|cardio|sled|1||t30|glutes,hams,calves/quads|Q3L1wdK9-j8|سحب الزلاجة للأمام|
sledRow|Sled row|Arms long, pull the sled to you, step back, repeat.|hpull|sled|1||||2P50Kc7J6xQ|تجديف بالزلاجة|rope
sledRope|Sled rope pull|Low hips, hand over hand, pull the sled in.|hpull|sled|2||t30|upperback,lats,biceps/forearms,abs|SiH5Xbgmhjw|سحب الزلاجة بالحبل|arm over arm
sledPress|Sled chest press|Stand behind the sled, press it away, step up.|hpush|sled|2||||JJBYF9VqJUo|ضغط الصدر بالزلاجة|
tireFlip|Tire flip|Chest low on the tire, drive with the legs, turn the hands over.|power|tire|3|lb,sh,el||glutes,quads,hams/chest,upperback,delts|AFl4ZXvZq5w|قلب الإطار|strongman
sledgeHit|Sledgehammer slams|Slide the top hand down, hit the tire, switch sides.|cardio|tire|2|lb,sh|u|lats,abs,obliques/delts,forearms|6dDuLxF_2XU|ضرب المطرقة على الإطار|strongman
yokeWalk|Yoke walk|Bar on the upper back, brace, quick short steps.|carry|yoke|3|lb|t20|upperback,glutes,abs/quads,traps|p8oWFaK-NWc|مشي النير|strongman
atlasStone|Atlas stone load|Lap the stone, squeeze, drive the hips through.|hinge|stone|3|lb,el||glutes,hams,upperback/biceps,lowerback|ItFKJ5b0IX8|رفع حجر أطلس|strongman
logPress|Log clean and press|Lap the log, roll it to the chest, press overhead.|power|log|3|lb,sh||delts,glutes,triceps/upperback,quads|HFWpRUpR6KU|كلين ثم ضغط باللوج|strongman
frameCarry|Farmer handles carry|Heavy handles, stand tall, fast feet.|carry|handles|2||t30||vi4X2iSOyiA|حمل مقابض المزارع|strongman
ropeClimb|Rope climb|Lock the feet, stand up, reach high.|vpull|rope2|3|sh,el||lats,biceps,forearms/abs,upperback|nQ01taiuuKU|تسلق الحبل|
ropeSlam|Battle rope slams|Both hands up, slam down with the hips.|cardio|rope2|1|sh,lb|t20|lats,abs,delts/glutes|7kQrqzmI9oU|ضرب حبال القتال|
ropeCircle|Battle rope circles|Soft knees, draw circles outward, then inward.|cardio|rope2|1|sh|t20|delts/abs,forearms|y5_5d-D4hXE|دوائر حبال القتال|
ropeDouble|Battle rope double waves|Both arms together, hips quiet, fast rhythm.|cardio|rope2|1|sh|t20|delts,lats/abs,forearms|Q4En4X5NUNE|موجات مزدوجة بحبال القتال|
treadRun|Treadmill run|Tall posture, short quick steps, relaxed hands.|cardio|cardio|1|kn,an|t300b||UIyZUHq2UdU|جري على جهاز السير|running
treadWalk|Incline treadmill walk|Set the incline, do not hold the rails, steady pace.|cardio|cardio|1||t300b|glutes,calves,hams/quads|HwXYMPGjlUg|مشي على السير المائل|12-3-30
elliptical|Elliptical trainer|Push and pull the handles, heels light, steady rhythm.|cardio|cardio|1||t300b||fh16ENgLHVc|جهاز الإليبتيكال|cross trainer
spinBike|Stationary bike|Seat at hip height, smooth circles, relaxed shoulders.|cardio|cardio|1||t300b||6Xp-d7daua0|الدراجة الثابتة|spin cycling
recumbent|Recumbent bike|Back supported, slight knee bend at full reach.|cardio|cardio|1||t300b||YM4407DzDGk|الدراجة المستلقية|cycling
curveRun|Curved treadmill run|Lean slightly, pull the belt with the forefoot.|cardio|cardio|2|hm,an|t60b||gC-eX9k2DIw|جري على السير المنحني|assault runner
stepMill|Step-up cardio on a low step|Up, up, down, down. Switch the lead foot.|cardio|box|1|kn|t60||7QMJTvu9bC8|صعود ونزول الدرجة|step aerobics
neckFlex|Neck flexion with a plate|Lie on your back, towel and light plate on the forehead, nod up.|neck|plate|2|nk|||U0sH-DhMIjw|ثني الرقبة بالقرص|
neckExt|Neck extension with a plate|Lie face down, light plate behind the head, lift level.|neck|plate|2|nk|||-S5i3suvAb4|مد الرقبة بالقرص|
neckHarness|Neck harness extension|Flat back, light load, lift the head to level.|neck|plate|2|nk|||J9HJEBTY874|مد الرقبة بالحزام|
neckIso|Isometric neck holds|Hand against the head, push gently, no movement. Front, back and sides.|neck|bw|1|nk|t20||Diy8LwHR5bw|ثبات الرقبة بمقاومة اليد|
neckBand|Banded neck resistance|Band around the head, resist smoothly in each direction.|neck|band|1|nk|||XBYbUIp248w|تقوية الرقبة بالشريط المطاطي|
neckSide|Side-lying neck lift|Lie on your side, lift the head level, hold a second.|neck|bw|1|nk|u||eZy0XJOLxTQ|رفع الرقبة الجانبي|
plateWrist|Plate wrist curl|Hold a plate by the edge, palm up, curl the wrist.|fore|plate|1|wr|u||0zpWThIpr1A|ثني الرسغ بالقرص|
fatGrip|Fat-grip dumbbell hold|Thick handle, arms long, hold as long as you can.|fore|db|2||t20||GnDFh_zHyZ8|ثبات القبضة السميكة|
saHang|One-arm dead hang|Shoulder active, body still, free hand ready to help.|fore|bar|3|sh,el|t15u|forearms,lats/upperback|kCRzNL3SXeU|تعلق بيد واحدة|
ricebucket|Rice bucket work|Hands in the rice, open, close and turn.|fore|bw|1||t45||Cvi2xCrvNNc|تمرين دلو الأرز|grip
`;
/* warm-up, mobility and stretch drills: id | name | cue | kinds w m s | equipment | dose | joints to watch | flags (t timed, u each side, b band, f roller, r rehab) | muscles | video | Arabic name | other names */
const MORE_DRILLS = `
downDog|Downward dog|Hips high, heels toward the floor, long spine.|ms|bw|30|wr,hm|t|hams,calves/lats,delts|oiDySnPbdAA|وضعية الكلب المتجه للأسفل|yoga
cobra|Cobra stretch|Hands under the shoulders, lift the chest, hips heavy.|ms|bw|30|lb|t|abs/hipflex,chest|hLcRmb87fOo|وضعية الكوبرا|yoga
upDog|Upward-facing dog|Press the floor, chest open, thighs off the floor.|ms|bw|20|lb,wr|t|abs/hipflex,chest|cIX73v498u4|وضعية الكلب المتجه للأعلى|yoga
warrior1|Warrior I|Long stance, front knee bent, arms up, back heel down.|ms|bw|30|kn|tu|hipflex,quads/glutes,delts|ag0U_o8vSeI|وضعية المحارب الأولى|yoga
warrior2|Warrior II|Front knee over the ankle, arms long, gaze over the hand.|ms|bw|30|kn|tu|adductors,quads/glutes,delts|6Mckvi-vsZw|وضعية المحارب الثانية|yoga
warrior3|Warrior III|Hinge on one leg, body long from head to heel.|ms|bw|20|lb|tu|glutes,hams/abs|_c195zW1ixk|وضعية المحارب الثالثة|yoga balance
triangle|Triangle pose|Legs long, slide the hand down the shin, chest open.|ms|bw|30|hm|tu|hams,obliques/adductors|kh2EPAPKoMs|وضعية المثلث|yoga
treePose|Tree pose|Foot on the inner thigh or calf, stand tall.|ms|bw|30|an|tu|glutes,calves/adductors|PZ1zAvcKzrg|وضعية الشجرة|yoga balance
chairPose|Chair pose|Sit back, arms up, weight in the heels.|ms|bw|30|kn|t|quads,glutes/abs|zE79rJZGPLg|وضعية الكرسي|yoga
bridgePose|Bridge pose|Feet down, lift the hips, open the chest.|ms|bw|30|nk|t|glutes,hams/hipflex|MFrVchZ9RBY|وضعية الجسر|yoga
boatPose|Boat pose|Balance on the sit bones, chest tall, shins level.|ms|bw|20|lb|t|abs,hipflex/|3anGXFnW4o4|وضعية القارب|yoga
sunSal|Sun salutation|Flow from standing to plank, cobra, down dog and back.|w|bw|3|wr,lb||hams,delts/abs,calves|Y5eW63PNk80|تحية الشمس|yoga flow
puppy|Puppy pose|Hips over the knees, slide the arms forward, chest sinks.|ms|bw|30|sh|t|lats/chest,upperback|dAEi8j6Agmg|وضعية الجرو|yoga extended
cow|Cow face arms|One hand over, one under, reach toward each other.|s|bw|30|sh|tu|triceps/delts,lats|4MG1RhcIZ_Y|وضعية وجه البقرة للذراعين|yoga shoulder
pilHundred|Pilates hundred|Low back down, legs long, pump the arms, breathe.|w|bw|45|nk,lb|t|abs/hipflex|p1PIvaHYiW4|تمرين المئة في البيلاتس|pilates
pilRollup|Pilates roll-up|Peel the spine up one bone at a time, reach forward.|w|bw|8|lb||abs/hams|Qlxkb9dPTqU|تمرين اللف للأعلى في البيلاتس|pilates
pilSingle|Pilates single-leg stretch|Head up, hug one knee, switch smoothly.|w|bw|10|nk|u|abs/hipflex|E088MtBUqB4|شد الساق الواحدة في البيلاتس|pilates
pilTeaser|Pilates teaser|Roll up into a V, arms long, lower with control.|w|bw|6|lb||abs,hipflex/|GtULqwNxTtE|تمرين التيزر في البيلاتس|pilates
pilSwan|Pilates swan|Face down, lift the chest long, neck relaxed.|m|bw|8|lb||lowerback,upperback/glutes|4K2K4iSblvw|تمرين البجعة في البيلاتس|pilates
pilSideKick|Pilates side kick|On your side, swing the top leg front and back, trunk still.|w|bw|10||u|glutes/abs,hipflex|tFCdXjSm50w|ركلة جانبية في البيلاتس|pilates
pilSaw|Pilates saw|Sit tall, legs wide, rotate and reach past the foot.|m|bw|6|lb|u|obliques,hams/upperback|GOvdpCpEiLQ|تمرين المنشار في البيلاتس|pilates
rollQuad|Foam roll quads|Forearms down, roll from hip to above the knee.|m|foam|45||tf|quads/hipflex|TFIEC3WmQb0|تدليك الفخذ الأمامي بالأسطوانة|foam rolling SMR
rollHam|Foam roll hamstrings|Hands behind you, roll from the glutes to above the knee.|m|foam|45||tf|hams/|7oeqtv1vXBE|تدليك العضلة الخلفية بالأسطوانة|foam rolling SMR
rollCalf|Foam roll calves|One leg over the other, turn the foot in and out.|m|foam|45||tf|calves/|9oZXIdOI-Sw|تدليك السمانة بالأسطوانة|foam rolling SMR
rollGlute|Foam roll glutes|Ankle on the knee, lean into that side.|m|foam|45||tfu|glutes/|Y3hDiI_i-fo|تدليك الأرداف بالأسطوانة|foam rolling piriformis SMR
rollIT|Foam roll outer thigh|Side-lying, top foot helps, roll hip to knee.|m|foam|45||tfu|quads,glutes/|Sr9RWVMzyi8|تدليك الفخذ الخارجي بالأسطوانة|foam rolling IT band SMR
rollLat|Foam roll lats|Side-lying, arm overhead, roll below the armpit.|m|foam|30||tfu|lats/reardelts|QmBx0M2yzr0|تدليك الظهر الجانبي بالأسطوانة|foam rolling SMR
rollAdd|Foam roll inner thigh|Face down, knee out to the side, roll the inner thigh.|m|foam|30||tfu|adductors/|B_Y4HdEI4Wc|تدليك الفخذ الداخلي بالأسطوانة|foam rolling adductor SMR
rollBack|Foam roll upper back|Arms crossed, hips up, roll mid to upper back.|m|foam|45||tf|upperback/lats|q4lro3i2lRI|تدليك أعلى الظهر بالأسطوانة|foam rolling thoracic SMR
ballPec|Chest release with a ball|Ball between the wall and the chest, small slow moves.|m|foam|30||tfu|chest/delts|SmBeuQznQlM|تدليك الصدر بالكرة|lacrosse ball SMR
ballGlute|Glute release with a ball|Sit on the ball, lean into tender spots.|m|foam|30||tfu|glutes/|w0gyYXdrfIg|تدليك الأرداف بالكرة|lacrosse ball piriformis SMR
shinbox|Shinbox get-up|From 90/90, drive the hips up tall, sit back down.|m|bw|5|kn|u|glutes,hipflex/adductors|EgavJ_Nm4Bk|نهوض من وضعية 90/90|hip mobility
cossackM|Hip airplane|Hinge on one leg, open and close the hips.|m|bw|5|lb|u|glutes/hams,abs|uEqg50HSqMk|طائرة الورك|hip stability
ankleBand|Banded ankle mobilization|Band pulls the ankle back, knee drives over the toes.|m|band|10|an|ub|calves/shins|BRcyc9FmmWk|تحريك الكاحل بالشريط المطاطي|dorsiflexion mobility
hipBand|Banded hip distraction|Band high on the thigh, lunge away from the anchor.|m|band|45|hp|tub|hipflex,glutes/|bHcEwmu9XaA|تحرير الورك بالشريط المطاطي|hip mobility
shoulderBand|Banded lat and shoulder stretch|Hold the band overhead, step back, hips low.|s|band|30|sh|tub|lats/delts,triceps|1L0PB5KrIt8|إطالة الظهر والكتف بالشريط المطاطي|
elevHam|Hamstring stretch on a bench|Heel on a bench, hips square, hinge forward.|s|bw|30|hm|tu|hams/calves|s0P5KJpPJBE|إطالة العضلة الخلفية على البنش|
jeffHam|PNF hamstring stretch|Push into the strap for five seconds, relax, go deeper.|s|bw|40|hm|tu|hams/|LEJTfry1lXg|إطالة العضلة الخلفية بالشد والاسترخاء|contract relax
splitsFront|Front split stretch|Support with the hands, hips square, slide down.|s|bw|40|hm,gr|tu|hams,hipflex/|Ul0mKWgAhkA|إطالة السبليت الأمامي|splits
straddle|Seated straddle stretch|Legs wide, sit tall, walk the hands forward.|s|bw|40|gr,hm|t|adductors,hams/|Lzu56ewPmPI|إطالة الساقين المفتوحتين جلوسًا|pancake
pancakeGM|Pancake good morning|Legs wide, hinge forward and sit up tall.|m|bw|8|gr,hm||adductors,hams/hipflex|VI-U7fPV6Mw|انحناء الساقين المفتوحتين|pancake
toeTouch|Standing toe touch|Soft knees, hang down, reach for the toes.|m|bw|8|lb,hm||hams/lowerback|ILMGSsTfsWs|لمس أصابع القدمين وقوفًا|
scorpion|Scorpion reach|Face down, reach one heel toward the opposite hand.|m|bw|6|lb|u|hipflex,obliques/chest|qLLsrpBQUbM|تمرين العقرب|dynamic
ironCross|Lying iron cross|On your back, swing one leg across to the other hand.|m|bw|6|lb|u|hams,obliques/glutes|0qITFFJcqrQ|الصليب الحديدي مستلقيًا|dynamic
kneeHugWalk|Walking knee hug|Hug the knee to the chest, rise on the toes, step.|w|bw|8||u|glutes/calves,hipflex|zTS-7kZ2ym0|ضم الركبة مع المشي|dynamic warm-up
quadPullWalk|Walking quad pull|Heel to the glute, reach up, step.|w|bw|8|kn|u|quads/hipflex|Lik0nMLjeCg|شد الفخذ الأمامي مع المشي|dynamic warm-up
toySoldier|Frankenstein walk|Straight leg up to the opposite hand, step.|w|bw|8|hm|u|hams/hipflex,abs|iHwAqKOGuIo|مشي فرانكشتاين|toy soldier dynamic warm-up
gateOpen|Open and close the gate|Lift the knee, swing it out, then in.|w|bw|8||u|hipflex,adductors/glutes|1cpY_x7yr8c|فتح وإغلاق البوابة|hip warm-up
ankleHop|Ankle bounces|Small bounces on both feet, ankles stiff, knees soft.|w|bw|20|ac,an|t|calves/|SvdTQ0xRk7Y|ارتداد الكاحل|warm-up pogo
shoulderPass|Stick pass-through|Wide grip on a stick, straight arms, over and back.|wm|stick|10|sh||delts,chest/lats|wRYQMVvrlRM|تمرير العصا فوق الرأس|dowel dislocates
proneCobra|Prone cobra hold|Face down, thumbs up, squeeze the shoulder blades.|wm|bw|20|lb|t|upperback,reardelts/lowerback|HyZDhy6EaSQ|ثبات الكوبرا على البطن|posture
serratusWall|Serratus wall slide with roller|Forearms on a roller, slide up, push the wall away.|wm|foam|10||f|delts,upperback/chest|jpKHOr_xhwk|انزلاق الجدار بالأسطوانة|scapular
scapCAR|Scapular circles|Arms still, circle the shoulder blades slowly.|wm|bw|8|||traps,upperback/|caRmqZPiGWc|دوائر لوح الكتف|scapular CARs
sleeperBand|Doorway shoulder external rotation stretch|Elbow at the side, hand on the frame, turn away.|s|bw|30|sh|tu|chest/delts|tS4ccEjY8O8|إطالة الدوران الخارجي للكتف|
pronatorSt|Prayer stretch|Palms together, lower the hands, elbows wide.|s|bw|30|wr|t|forearms/|CpWu8i0NcN0|إطالة الرسغ بوضعية الدعاء|wrist
revPrayer|Reverse prayer stretch|Backs of the hands together, lift the elbows.|s|bw|30|wr|t|forearms/|ifACmaab3Co|إطالة الرسغ المعكوسة|wrist
thumbSt|Thumb and wrist stretch (Finkelstein)|Thumb inside the fist, tilt toward the little finger.|s|bw|20|wr|tu|forearms/|KwLEccs4CXo|إطالة الإبهام والرسغ|
medianGlide|Median nerve glide|Arm out, bend and straighten the wrist as the head tilts.|m|bw|8||ru|forearms/biceps|wtS5dufDTG0|انزلاق العصب الأوسط|nerve floss
scmStretch|Front-of-neck stretch|Hand on the collarbone, look up and away.|s|bw|20|nk|tu|neck/|oIu1x25lp2A|إطالة مقدمة الرقبة|SCM
pirifSeat|Seated figure-4 stretch|Ankle on the knee, sit tall, lean forward.|s|bw|30|kn|tu|glutes/|b2FwygFSgn0|إطالة الأرداف جلوسًا|piriformis desk
deskTspine|Chair thoracic extension|Hands behind the head, lean back over the chair.|m|bw|8|||upperback/|sAMp2ItdmQM|مد أعلى الظهر على الكرسي|desk
deskHipHinge|Seated cat-cow|Sit tall, round and arch the spine gently.|m|bw|10|||lowerback,upperback/abs|bI6OhBc42Rw|القطة والبقرة جلوسًا|desk chair
hipIRlift|Seated hip internal rotation lift|In 90/90, lift the back foot without leaning.|m|bw|8||u|glutes,hipflex/|WLMSzXQTVrA|رفع الدوران الداخلي للورك|hip mobility
proneHipIR|Lying knee drops|Feet wide, let the knees fall side to side.|m|bw|10||u|glutes/hipflex|6dXMFmfiIeU|إسقاط الركبتين جانبًا|windshield wipers hip mobility
lungeMatrix|Lunge with overhead reach|Step into a lunge, reach up and over.|wm|bw|6|kn|u|hipflex,obliques/quads,lats|SVL_VmM1ExY|اندفاع مع مد الذراع فوق الرأس|warm-up
bootstrap|Squat to stand|Hold the toes, drop the hips, stand with long legs.|wm|bw|8|lb||hams,adductors/glutes|2B1p06bROd8|من القرفصاء إلى الوقوف|toe grab squat warm-up
gorillaSq|Deep squat with rotation|Sit deep, one hand down, reach the other up.|m|bw|5|kn|u|upperback,adductors/glutes|Ycd6P6U4Nco|قرفصاء عميقة مع دوران|
`;
/* movements the first library didn't have */
Object.assign(PAT_NEAR, { fore: ['bi', 'carry'], neck: ['shrug'], hipf: ['coreFlex', 'quad'] });
/* equipment of each move, its own muscles where they differ from its movement's, and the other names people search for */
const MV_KIT = {}, MV_MUSC_OWN = {}, MV_ALSO = {}, XM_MORE = {};
const KIT_EQ = { bb: 'bb', trap: 'bb', ez: 'bb', lm: 'bb', db: 'db', kb: 'kb', band: 'band', bw: 'bw', bar: 'bw', bench: 'bw', box: 'bw', rope: 'bw', foam: 'bw', stick: 'bw' }; // the rest are found in a gym
/* nothing to load: these log reps or seconds only */
const KIT_BW = ['bw', 'bar', 'bench', 'box', 'trx', 'rings', 'sb', 'bosu', 'hurdle', 'ladder', 'rope', 'rope2', 'band', 'cardio', 'bag', 'foam', 'stick'];
(function () {
  const list = (s) => (s ? s.split(',') : []), rows = (raw) => raw.trim().split('\n').map((l) => l.split('|'));
  const base = (id, n, c, kit, f, yt, ar, also) => {
    const e = E[id] = { n, c, a: [] }, t = f.match(/t(\d*)/);
    if (t) e.t = 1; if (f.includes('u')) e.u = 1; if ((KIT_BW.includes(kit) && !f.includes('w')) || f.includes('b')) e.bw = 1;
    YT[id] = yt; MV_KIT[id] = kit; if (also) MV_ALSO[id] = also; AR[n] = ar; return e;
  };
  const added = rows(MORE_RAW).map(([id, n, c, pat, kit, lvl, av, f, mu, yt, ar, also]) => {
    const e = base(id, n, c, kit, f, yt, ar, also); if (e.t) e.s = +f.match(/t(\d*)/)[1] || 30;
    META[id] = { pat, eq: KIT_EQ[kit] || 'gym', lvl: +lvl, av: list(av), main: f.includes('M') }; if (!f.includes('A')) META[id].x = 1;
    if (mu) { const [p, s] = mu.split('/'); MV_MUSC_OWN[id] = { p: list(p), s: list(s) }; }
    return id;
  });
  added.forEach((id) => { const m = META[id], same = Object.keys(META).filter((x) => x !== id && META[x].pat === m.pat); E[id].a = [...same.filter((x) => MV_KIT[x] === MV_KIT[id] || META[x].eq === m.eq), ...same.filter((x) => !META[x].x)].filter((x, i, l) => l.indexOf(x) === i).slice(0, 4); });
  rows(MORE_DRILLS).forEach(([id, n, c, k, kit, dose, av, f, mu, yt, ar, also]) => {
    const e = base(id, n, c, kit, f.replace('b', ''), yt, ar, also), [p, s] = mu.split('/'); if (e.t) e.s = +dose;
    XM_MORE[id] = { k, dose: +dose, p: list(p), s: list(s), tg: '', helps: [], av: list(av), band: f.includes('b'), rehab: f.includes('r'), tool: f.includes('f'), gym: false, x: 1 };
  });
})();

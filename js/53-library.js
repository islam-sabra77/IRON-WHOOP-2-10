"use strict";
/* =====================================================================
   FINDING A MOVE: what every picker and the search read
   One place knows each move's part of the body, its equipment and every word a person may type for it, in English and
   Arabic. Used by the coach's Add exercises, Add a move, the Plan Builder's picker and the search.
   The moves that were here before 11-more-exercises.js get their equipment, Arabic name and other names below:
   id | equipment | Arabic name | other names
   ===================================================================== */
const LIB_OLD = `
incMach|mach|ضغط الصدر المائل على الجهاز|incline chest press hammer strength
machChest|mach|ضغط الصدر على الجهاز بقبضة متوازية|chest press
cFly|cable|تفتيح الصدر بالكابل|cable crossover
sealRow|mach|تجديف تي بار مع سند الصدر|t bar
machRow|mach|تجديف على الجهاز بقبضة متوازية|hammer strength row
saCableRow|cable|تجديف بالكابل بذراع واحدة|one arm
machShoulder|mach|ضغط الكتف على الجهاز|shoulder press overhead
ngPulldown|cable|سحب علوي بقبضة متوازية|lat pull down v bar
assistPull|mach|عقلة بمساعدة الجهاز|assisted chin up pullup
saPulldown|cable|سحب علوي بذراع واحدة|one arm lat pull down
straightArm|cable|سحب الكابل بذراعين مستقيمتين|pullover lat prayer
cLat|cable|رفرفة جانبية بالكابل|side raise
machLat|mach|رفرفة جانبية على الجهاز|side raise
facePull|cable|سحب الحبل نحو الوجه|rear delt
revPec|mach|تفتيح خلفي على الجهاز|reverse fly rear delt machine
cRearFly|cable|تفتيح خلفي بالكابل|reverse fly
yRaise|cable|رفع بشكل Y بالكابل|lower trap
cableER|cable|دوران خارجي للكتف بالكابل|rotator cuff
ropePush|cable|ترايسبس بالحبل لأسفل|push down pressdown
vbarPush|cable|ترايسبس بمقبض V لأسفل|push down pressdown
kickback|cable|ركلة خلفية للترايسبس بالكابل|
crossExt|cable|فرد الترايسبس بالكابل عبر الجسم|
ropeHammer|cable|بايسبس هامر بحبل الكابل|
preacherM|mach|بايسبس بريتشر على الجهاز|scott curl
cableCurl|cable|بايسبس بالكابل|bicep curl
beltSquat|mach|سكوات بالحزام|
seatHam|mach|ثني الساقين جالسًا|leg curl hamstring
lyingHam|mach|ثني الساقين مستلقيًا|leg curl prone hamstring
ballCurl|sb|ثني الساقين على كرة التوازن|swiss ball hamstring
legPress|mach|ضغط الساقين|legpress
hackSq|mach|هاك سكوات على الجهاز|
standCalf|mach|رفع السمانة واقفًا|calves
smithCalf|smith|رفع السمانة على جهاز سميث|calves
seatCalf|mach|رفع السمانة جالسًا|calves soleus
hipAbd|mach|جهاز إبعاد الفخذين|abductor outer thigh
cableAbd|cable|إبعاد الورك بالكابل|abductor
machThrust|mach|جهاز دفع الورك|glute bridge
pullThrough|cable|سحب الكابل بين الساقين|
legExt|mach|فرد الساقين على الجهاز|quad extension
backExt45|mach|تمديد الظهر بزاوية 45|hyperextension
adductM|mach|جهاز ضم الفخذين|inner thigh
cableAdd|cable|ضم الورك بالكابل|inner thigh
pallof|cable|ضغط بالوف|anti rotation
smithSquat|smith|سكوات على جهاز سميث|
smithIncline|smith|ضغط الصدر المائل على جهاز سميث|
pecDeck|mach|جهاز تفتيح الصدر|butterfly machine fly
lowCableFly|cable|تفتيح الصدر بالكابل من أسفل لأعلى|upper chest
wideLat|cable|سحب علوي بقبضة واسعة|lat pull down
cableRow|cable|تجديف بالكابل جالسًا|low row
gluteKick|cable|ركلة خلفية للأرداف بالكابل|donkey kick
legPressCalf|mach|رفع السمانة على جهاز ضغط الساقين|calves
cableCrunch|cable|طحن البطن بالكابل|kneeling rope crunch
woodchop|cable|حركة الحطاب بالكابل|wood chop
sledPush|sled|دفع الزلاجة|prowler
battleRopes|rope2|حبال المعركة|battle rope
rowErg|cardio|جهاز التجديف|rower concept2 rowing
smithBench|smith|ضغط البنش على جهاز سميث|
cableCross|cable|كروس أوفر بالكابل من أعلى لأسفل|lower chest fly
machDip|mach|جهاز الغطس جالسًا|triceps dip
uprightRow|cable|سحب عمودي بالكابل|
cableOHExt|cable|فرد الترايسبس فوق الرأس بالكابل|overhead tricep
singleLegPress|mach|ضغط الساق الواحدة|one leg
standLegCurl|mach|ثني الساق واقفًا|hamstring
ghr|mach|رفع الخلفية والأرداف GHR|glute ham developer ghd
revHyper|mach|تمديد خلفي عكسي|reverse hyper
donkeyCalf|mach|رفع السمانة منحنيًا|calves
medBallSlam|mb|ضرب الكرة الطبية بالأرض|ball slam
assaultBike|cardio|دراجة هوائية للذراعين والساقين|assault bike echo fan bike
skiErg|cardio|جهاز التزلج|ski machine
stairClimber|cardio|جهاز صعود الدرج|stairmaster step mill
sledPull|sled|سحب الزلاجة للخلف|sled drag
pushup|bw|تمرين الضغط|press up pushup
tibRaise|bw|رفع مقدمة القدم والظهر للحائط|shin tibialis
heelWalk|bw|المشي على الكعبين|shin
copen|bench|بلانك كوبنهاغن|adductor side plank
deadBug|bw|الحشرة الميتة|
birdDog|bw|الطائر والكلب|
sidePlank|bw|بلانك جانبي|
sidePlankK|bw|بلانك جانبي على الركبتين|
mcgill|bw|طحن ماكغيل|
plank|bw|بلانك RKC|hardstyle front plank
bearHold|bw|ثبات الدب|bear plank
tempoSquat|bw|سكوات بطيء|
squatChair|bw|سكوات حتى الكرسي|sit to stand box squat
wallSit|bw|الجلوس على الحائط|
inclinePU|bw|ضغط مائل مع رفع اليدين|press up pushup
kneePU|bw|تمرين الضغط على الركبتين|press up pushup
closePU|bw|ضغط مائل بيدين متقاربتين|press up pushup triceps
doorRow|bw|تجديف بإطار الباب|
towelRow|bw|تجديف بالمنشفة على الباب|
proneYTW|bw|رفع Y-T-W منبطحًا|
towelCurl|bw|بايسبس ثابت بالمنشفة|
doorCurl|bw|بايسبس بإطار الباب|
bwRevLunge|bw|اندفاع خلفي بوزن الجسم|backward lunge
bwSplit|bw|سبليت سكوات بوزن الجسم|static lunge
chairStep|box|صعود على كرسي ثابت|step up
skater|bw|سكوات المتزلج|single leg
bwSLRDL|bw|رفعة رومانية بساق واحدة بوزن الجسم|romanian deadlift single leg
slBridge|bw|جسر الأرداف بساق واحدة|one leg
bedThrust|bw|دفع الورك والكتفان على السرير|
bridgeMarch|bw|جسر الأرداف مع رفع الركبتين|
latLunge|bw|اندفاع جانبي|side lunge
lungeKnee|bw|اندفاع خلفي مع رفع الركبة|
bearCrawl|bw|زحف الدب|
slCalfBW|bw|رفع السمانة بساق واحدة على درجة|calves
boxPistol|box|سكوات بساق واحدة حتى الصندوق|single leg
dips|bar|الغطس على المتوازي|parallel bar dip chest
pikePU|bw|ضغط بايك للكتف|handstand push up progression
pullup|bar|العقلة|pull ups chin
chinup|bar|عقلة بقبضة معكوسة|chin ups
invRow|bar|تجديف معكوس|australian pull up body row
benchDip|bench|غطس على المقعد|triceps dip
diamondPU|bw|ضغط الماسة|close grip push up pushup
fwdLunge|bw|اندفاع أمامي|
cossack|bw|سكوات القوزاق|side lunge
latStepDown|box|نزول جانبي من الدرجة|
nordic|bw|ثني الساقين نورديك|nordic curl
slHipThrust|bench|دفع الورك بساق واحدة|one leg
sideLyingAbd|bw|رفع الساق الجانبي مستلقيًا|side leg raise
hangLegRaise|bar|رفع الساقين معلقًا|
abWheel|handles|عجلة البطن|ab roller
hollow|bw|ثبات هولو|hollow hold
shoulderTap|bw|لمس الكتفين من البلانك|
revCrunch|bw|طحن عكسي|
legRaise|bw|رفع الساقين مستلقيًا|
mtnClimber|bw|متسلق الجبال|
burpee|bw|بيربي|
jumpRope|rope|نط الحبل|skipping rope
boxJump|box|القفز على الصندوق|plyometric
deadHang|bar|التعلق الثابت|hang
declinePU|bench|ضغط والقدمان مرفوعتان|press up pushup
archerPU|bw|ضغط الرامي|pushup
airSquat|bw|سكوات بوزن الجسم|air squat
sissySq|bw|سيسي سكوات|
curtsy|bw|اندفاع متقاطع|
gluteBridge|bw|جسر الأرداف|hip bridge
russianTwist|bw|اللف الروسي|
bicycleCrunch|bw|طحن الدراجة|
vUp|bw|تمرين V|
jumpSquat|bw|سكوات مع القفز|squat jump plyometric
broadJump|bw|القفز الطويل من الثبات|standing long jump
lmPress|lm|ضغط لاندماين من نصف ركوع|
trapDL|trap|ديدلفت بالبار السداسي|hex bar deadlift
hipThrust|bb|دفع الورك بالبار|glute
bbSquat|bb|سكوات خلفي بالبار|back squat high bar
frontSquat|bb|سكوات أمامي|
bbDeadlift|bb|ديدلفت|barbell deadlift
sumoDL|bb|ديدلفت سومو|barbell
bbRDL|bb|رفعة رومانية بالبار|RDL
goodMorning|bb|تمرين صباح الخير بالبار|
rackPull|bb|سحب من الدعامات|barbell
bbBench|bb|ضغط البنش بالبار|flat bench
bbIncline|bb|ضغط البنش المائل بالبار|
ohp|bb|ضغط فوق الرأس واقفًا بالبار|military press shoulder press OHP strict
bbRow|bb|تجديف منحني بالبار|bent over row
tbarRow|lm|تجديف تي بار|
meadowsRow|lm|تجديف ميدوز|
bbCurl|bb|بايسبس بالبار|bicep curl
ezCurl|ez|بايسبس بالبار المتعرج|
skull|ez|ترايسبس مستلقيًا بالبار المتعرج|lying triceps extension
cgBench|bb|ضغط البنش بقبضة ضيقة|CGBP triceps
declineBench|bb|ضغط البنش المنحدر بالبار|
pendlayRow|bb|تجديف بندلاي|dead row
bbShrug|bb|هز الكتفين بالبار|traps
revCurl|ez|بايسبس بقبضة معكوسة|forearm brachioradialis
landmineRot|lm|دوران لاندماين|landmine 180 twist
bandWalk|band|مشي جانبي بالشريط|lateral band walk crab walk
spanishSq|band|سكوات إسباني بالشريط|
tke|band|فرد الركبة الأخير بالشريط|TKE
pallofHold|band|ثبات بالوف|
clamshell|band|تمرين الصدفة|clam
bandFacePull|band|سحب الشريط نحو الوجه|
bandRow|band|تجديف بالشريط|
bandPress|band|ضغط الصدر بالشريط|
bandOHP|band|ضغط الكتف بالشريط|
bandCurl|band|بايسبس بالشريط|
bandPushdown|band|ترايسبس بالشريط لأسفل|
bandPullDown|band|سحب علوي بالشريط|
hipThrustBand|band|جسر الأرداف بالشريط|
incDB|db|ضغط الصدر المائل بالدمبل|incline bench
floorPress|db|ضغط الدمبل على الأرض|
flatDBng|db|ضغط الدمبل بقبضة متوازية|
csRow|db|تجديف بالدمبل مع سند الصدر|
saDBPress|db|ضغط الكتف بدمبل واحد|one arm shoulder press
dbLat|db|رفرفة جانبية بالدمبل|side raise
proneT|db|رفع T منبطحًا على المقعد المائل|
proneY|db|رفع Y منبطحًا على المقعد المائل|
sideER|db|دوران خارجي مستلقيًا بالدمبل|rotator cuff
hammer|db|بايسبس هامر بالدمبل|
crossHammer|db|بايسبس هامر عبر الجسم|
dbCurl|db|بايسبس بالدمبل|bicep curl
gobletBox|db|سكوات جوبلت حتى الصندوق|
rfess|db|سكوات بلغاري|bulgarian split squat RFESS
splitSq|db|سبليت سكوات بالدمبل|static lunge
revLunge|db|اندفاع خلفي بالدمبل|backward lunge
slCalf|db|رفع السمانة بساق واحدة|calves
dbBridge|db|جسر الأرداف بالدمبل|
dbRDL|db|رفعة رومانية بالدمبل|RDL
slRDL|db|رفعة رومانية بساق واحدة مع سند|single leg deadlift
stepUp|db|صعود الدرجة بالدمبل|
suitcase|db|حمل الحقيبة|one sided carry
farmer|db|مشية المزارع|farmers walk
gobletSq|db|سكوات جوبلت|
kbSwing|kb|أرجحة الكيتلبل|russian swing
kbDeadlift|kb|ديدلفت بالكيتلبل|
dbBench|db|ضغط البنش بالدمبل|flat bench
dbFly|db|تفتيح الصدر بالدمبل|flye
dbOHP|db|ضغط الكتف بالدمبل جالسًا|overhead press
arnold|db|ضغط أرنولد|
dbRow|db|تجديف بدمبل واحد|single arm
dbShrug|db|هز الكتفين بالدمبل|traps
concCurl|db|بايسبس تركيز|
inclineCurl|db|بايسبس على المقعد المائل|
spiderCurl|db|بايسبس العنكبوت|
ohDbExt|db|فرد الترايسبس فوق الرأس بالدمبل|french press
walkLunge|db|اندفاع مع المشي|walking lunges
frontRaise|db|رفع أمامي بالدمبل|
rearDbFly|db|رفرفة خلفية منحنيًا|reverse fly rear delt
kbPress|kb|ضغط الكتف بالكيتلبل|
dbPullover|db|بلوفر بالدمبل|
kbRow|kb|تجديف بالكيتلبل|
dbPreacher|db|بايسبس بريتشر بالدمبل|
zottman|db|بايسبس زوتمان|
dbSkull|db|ترايسبس مستلقيًا بالدمبل|lying triceps extension
kbGoblet|kb|سكوات جوبلت بالكيتلبل|
sumoDbSq|db|سكوات سومو بالدمبل|plie squat
tgu|kb|النهوض التركي|TGU get up
platePinch|plate|قبض الأقراص بالأصابع|
towelHang|bar|التعلق بالمنشفة|
wristRoller|handles|بكرة الرسغ|forearm
gripper|handles|ضغط مقوي القبضة|
dbHold|db|ثبات حمل دمبل ثقيل|farmer hold
wristCurl|db|ثني الرسغ بالدمبل|forearm
revWrist|db|ثني الرسغ العكسي بالدمبل|forearm extension
fingerExt|band|فتح الأصابع بالشريط|
scapPull|bar|عقلة لوح الكتف|scap pull up
negPullup|bar|عقلة سلبية|eccentric pull up
bandPullup|band|عقلة بمساعدة الشريط|assisted pullup
flexHang|bar|تعلق والذراعان مثنيتان|chin over bar hold
archerPull|bar|عقلة الرامي|
lsitTuck|handles|ثبات L والركبتان مضمومتان|
lsit|handles|ثبات L|
wallHS|bw|الوقوف على اليدين عند الحائط|
pseudoPlanche|bw|ضغط بلانش المائل|
dipSupport|bar|ثبات على المتوازي|
crow|bw|وضعية الغراب|
starReach|bw|وصول النجمة بساق واحدة|Y balance
heelToe|bw|المشي كعبًا لمشط|tandem walk
slHopStick|bw|قفزة بساق واحدة مع الثبات|
hangKnee|bar|رفع الركبتين معلقًا|
mbRotThrow|mb|رمي الكرة الطبية مع الدوران|
latBound|bw|قفزات جانبية|skater jump
pogo|bw|قفزات بوغو|ankle hops
kbRack|kb|حمل الكيتلبل أمام الصدر|
ohCarry|db|حمل الوزن فوق الرأس|waiter walk
catCamel|bw|القطة والجمل|cat cow
openBook|bw|فتح الكتاب للظهر العلوي|thoracic rotation
thread|bw|إدخال الخيط في الإبرة|
crossBody|bw|إطالة الكتف عبر الجسم|
sleeper|bw|إطالة النائم للكتف|
wallSlide|bw|انزلاق الذراعين على الحائط|
bandPA|band|شد الشريط للجانبين|
bandER|band|دوران خارجي للكتف بالشريط|rotator cuff
hipFlexPPT|bw|إطالة ثني الورك من نصف ركوع|
couch|bw|إطالة الأريكة|
kneeWall|bw|دفع الركبة نحو الحائط للكاحل|ankle mobility
slantCalf|handles|إطالة السمانة على لوح مائل|
mckenzie|bw|رفع الصدر منبطحًا|press up cobra
hip9090|bw|تبديل الورك 90/90|
adductRock|bw|تأرجح العضلة الضامة|
tkeMob|band|فرد الركبة بالشريط للتهيئة|
bridgePPT|bw|جسر الأرداف مع إمالة الحوض|
slBalance|bw|التوازن على ساق واحدة|
worldGreatest|bw|أفضل إطالة في العالم|
wristStretch|bw|إطالة باسطات الرسغ|
bikeWU|cardio|دراجة سهلة أو مشي مائل|
marchWU|bw|المشي في المكان مع الذراعين|
scapPU|bw|ضغط لوح الكتف|scapular push up
childPose|bw|وضعية الطفل مع التنفس|
rowWU|cardio|تجديف سهل للإحماء|
stepJack|bw|قفز الفتح دون قفز|low impact jumping jack
armCircle|bw|دوائر الذراعين|
shoulderCARs|bw|دوران الكتف الكامل|
pushupPlus|bw|ضغط بلس على الركبتين|serratus
wallAngel|bw|ملائكة الحائط|
bandDislocate|band|تمرير الشريط فوق الرأس|shoulder dislocates
bandPulldown|band|سحب الشريط بذراعين مستقيمتين|
bandCurlW|band|بايسبس خفيف بالشريط|
bandPushdownW|band|ترايسبس خفيف بالشريط|
wristCircle|bw|دوائر وتأرجح الرسغ|
tspineExt|foam|فرد الظهر العلوي على الأسطوانة|thoracic foam roll
windmill|bw|الطاحونة مستلقيًا على الجانب|
neckCARs|bw|دوائر الرقبة البطيئة|
chinTuck|bw|سحب الذقن للداخل|
pelvicTilt|bw|إمالة الحوض مستلقيًا|
pptHold|bw|ثبات إمالة الحوض الخلفية|
deadBugPPT|bw|الحشرة الميتة مع إمالة الحوض|
revCrunchW|bw|طحن عكسي بطيء|
birdDogW|bw|الطائر والكلب ببطء|
legSwingF|bw|أرجحة الساق للأمام والخلف|
legSwingS|bw|أرجحة الساق للجانبين|
walkLungeTw|bw|اندفاع مع المشي واللف|
spiderman|bw|اندفاع سبايدرمان مع مد الذراع|
inchworm|bw|دودة القياس|
goodMorningW|bw|صباح الخير بوزن الجسم|
glBridgeW|bw|جسر الأرداف للإحماء|
fireHydrant|bw|رفع الركبة الجانبي على أربع|
monsterWalk|band|مشية الوحش بالشريط|
spanishSquat|band|ثبات السكوات الإسباني|
squatPry|bw|فتح الوركين في السكوات العميق|
hipCARs|bw|دوران الورك الكامل|
frogRock|bw|تأرجح الضفدع|
bretzel|bw|إطالة بريتزل|
nerveFloss|bw|انزلاق العصب الوركي|sciatica
ankleCircle|bw|دوائر الكاحل|
calfRaiseW|bw|رفع السمانة ببطء|
plantarRoll|foam|تدليك باطن القدم بالكرة|
pecDoor|bw|إطالة الصدر عند الباب|
pecCorner|bw|إطالة الصدر في الزاوية|
latStretch|bench|إطالة الظهر العريض على المقعد|
childSide|bw|وضعية الطفل مع ميل جانبي|
tricepsOH|bw|إطالة الترايسبس فوق الرأس|
bicepsWall|bw|إطالة البايسبس عند الحائط|
frontDelt|bw|إطالة الكتف الأمامي خلف الظهر|
wristFlex|bw|إطالة ثني الرسغ|
upperTrap|bw|إطالة أعلى الترابيس|neck
levator|bw|إطالة رافعة لوح الكتف|neck
selfHug|bw|إطالة أعلى الظهر بالعناق|
sphinx|bw|إطالة أبو الهول|
sideBend|bw|ميل جانبي واقفًا|
supineTwist|bw|لف العمود الفقري مستلقيًا|
quadStand|bw|إطالة الفخذ الأمامية واقفًا|
quadSide|bw|إطالة الفخذ الأمامية مستلقيًا على الجانب|
lizard|bw|وضعية السحلية|
hamStrap|handles|إطالة الخلفية بالحزام مستلقيًا|
hamSeated|bw|إطالة الخلفية جالسًا|
forwardFold|bw|انحناء أمامي واقفًا|
figure4|bw|إطالة الأرداف على شكل 4|piriformis
pigeon|bw|وضعية الحمامة|
butterfly|bw|إطالة الفراشة|groin
frogStretch|bw|إطالة الضفدع|
happyBaby|bw|وضعية الطفل السعيد|
kneeChest|bw|ضم الركبة إلى الصدر|
outerHip|bw|إطالة الورك الخارجي واقفًا|IT band
calfWall|bw|إطالة السمانة عند الحائط بركبة مستقيمة|
soleusWall|bw|إطالة السمانة عند الحائط بركبة مثنية|
shinStretch|bw|إطالة مقدمة الساق من الركوع|
toeStretch|bw|إطالة أصابع القدم|
squatHold|bw|ثبات السكوات العميق|
wristEcc|db|إنزال بطيء لباسطات الرسغ|tennis elbow
flexbar|handles|لف القضيب المرن العكسي|tennis elbow tyler twist
`;
LIB_OLD.trim().split('\n').forEach((l) => { const [id, kit, ar, also] = l.split('|'); MV_KIT[id] = kit; if (also) MV_ALSO[id] = also; if (E[id] && !AR[E[id].n]) AR[E[id].n] = ar; });
AR['A newer exercise'] = 'تمرين أحدث'; AR['Update IRON to see this exercise.'] = 'حدّث IRON لرؤية هذا التمرين.';
EXDB_COUNT = new Set(Object.keys(E).filter((id) => id !== 'rampUp').map((id) => E[id].n + MV_KIT[id])).size; // two warm-ups are also exercises, counted once
const libN = (n) => n.toLocaleString('en-US');
/* skill moves have no movement of their own in META, so automatic plans never pick them */
const LIB_SK = {};
Object.entries({ fore: 'platePinch towelHang wristRoller gripper wristCurl revWrist fingerExt wristEcc flexbar', carry: 'dbHold kbRack ohCarry', vpull: 'scapPull negPullup bandPullup flexHang archerPull', coreFlex: 'lsitTuck lsit hangKnee', vpush: 'wallHS crow', hpush: 'pseudoPlanche', tri: 'dipSupport', lunge: 'starReach', calf: 'heelToe', power: 'slHopStick mbRotThrow latBound pogo' })
  .forEach(([p, ids]) => ids.split(' ').forEach((id) => { LIB_SK[id] = p; }));
const libPat = (id) => (META[id] ? META[id].pat : LIB_SK[id] || '');

/* ---------- equipment: name, Arabic name, other words people type ---------- */
const LIB_KIT = {
  bb: ['Barbell', 'بار', 'bb bar free weights بار حر حديد'], trap: ['Trap bar', 'بار سداسي', 'barbell hex bar بار'], ez: ['EZ bar', 'بار متعرج', 'barbell curl bar بار زجزاج'], lm: ['Landmine', 'بار مثبت', 'barbell لاندماين بار'], plate: ['Weight plate', 'طارة', 'plate disc قرص وزن'],
  db: ['Dumbbell', 'دمبل', 'db dumbell dumbel free weights دامبل دمبلز'], kb: ['Kettlebell', 'كيتلبل', 'kb kettle bell kettlebel كيتل بل كرة حديدية'], cable: ['Cable', 'كابل', 'pulley cabel machine كيبل بكرة جهاز'], mach: ['Machine', 'جهاز', 'machines gym آلة اجهزة'], smith: ['Smith machine', 'جهاز سميث', 'smith سميث بار'],
  bw: ['Bodyweight', 'وزن الجسم', 'body weight no equipment calisthenics home بدون معدات منزل'], bench: ['Bench', 'مقعد', 'bodyweight chair بنش كرسي'], box: ['Box', 'صندوق', 'bodyweight step platform بوكس درجة'],
  bar: ['Pull-up bar', 'عقلة', 'bar hanging bodyweight calisthenics تعلق'], rings: ['Gym rings', 'حلقات', 'rings gymnastics bodyweight calisthenics جمباز'], trx: ['Suspension straps', 'حبال التعليق', 'trx suspension trainer strap bodyweight تي ار اكس احزمة'], handles: ['Parallel bars', 'متوازي', 'dip bars handles parallettes bodyweight calisthenics'],
  band: ['Band', 'شريط مطاطي', 'resistance band elastic loop مطاط استيك باند مقاومة'], sb: ['Stability ball', 'كرة سويسرية', 'swiss ball exercise ball gym ball كرة توازن'], mb: ['Medicine ball', 'كرة طبية', 'med ball slam ball wall ball'], bosu: ['Bosu', 'بوسو', 'balance ball كرة'],
  sled: ['Sled', 'زلاجة', 'prowler strongman دفع'], sand: ['Sandbag', 'كيس رمل', 'strongman bag'], tire: ['Tire', 'إطار', 'tyre strongman'], yoke: ['Yoke', 'نير', 'strongman'], stone: ['Atlas stone', 'حجر أطلس', 'strongman'], log: ['Log', 'جذع', 'strongman'],
  cardio: ['Cardio machine', 'جهاز كارديو', 'machine treadmill bike rower elliptical'], rope: ['Jump rope', 'حبل القفز', 'skipping rope نط الحبل'], rope2: ['Battle ropes', 'حبال المعركة', 'ropes rope'], ladder: ['Agility ladder', 'سلم الرشاقة', 'speed ladder'], hurdle: ['Hurdle', 'حاجز', 'hurdles'], bag: ['Punching bag', 'كيس ملاكمة', 'boxing heavy bag'],
  foam: ['Foam roller', 'أسطوانة', 'roller foam rolling massage رول فوم'], stick: ['Stick', 'عصا', 'dowel pvc broomstick'],
};
const libKit = (id) => LIB_KIT[MV_KIT[id]] || LIB_KIT.bw, libKitL = (id) => { const k = libKit(id); return LA(k[0], k[1]); };
/* the equipment an answer to "where do you train" covers: one of the six kinds the plans use */
const libEq = (id) => (META[id] ? META[id].eq : XM[id] && XM[id].gym ? 'gym' : typeof SK_NEW === 'object' && SK_NEW[id] ? SK_NEW[id][4] : KIT_EQ[MV_KIT[id]] || 'gym');
const LIB_EQG = [['', 'Any equipment', 'كل المعدات'], ['bb', 'Barbell', 'بار', 'bb trap ez lm plate'], ['db', 'Dumbbell', 'دمبل', 'db'], ['gym', 'Machine', 'أجهزة', 'mach smith'], ['cable', 'Cable', 'كابل', 'cable'], ['kb', 'Kettlebell', 'كيتلبل', 'kb'], ['bw', 'Bodyweight', 'وزن الجسم', 'bw bench box'], ['bar', 'Bar, rings, straps', 'عقلة وحلقات وحبال', 'bar rings trx handles'], ['band', 'Band', 'شريط مطاطي', 'band'], ['ball', 'Balls', 'كرات', 'mb sb bosu'], ['strong', 'Sled, sandbag', 'زلاجة وكيس رمل', 'sled sand tire yoke stone log'], ['cardio', 'Cardio kit', 'معدات كارديو', 'cardio rope rope2 ladder hurdle bag'], ['roll', 'Roller, stick', 'أسطوانة وعصا', 'foam stick']];

/* ---------- part of the body ---------- */
const LIB_PARTS = [['all', 'All', 'الكل'], ['chest', 'Chest', 'الصدر', 'hpush fly'], ['back', 'Back', 'الظهر', 'hpull vpull shrug'], ['shoulders', 'Shoulders', 'الكتفان', 'vpush lat rear cuff'], ['arms', 'Arms', 'الذراعان', 'bi tri fore'], ['legs', 'Legs', 'الرجلان', 'squat lunge quad calf tib abd add hipf'], ['post', 'Glutes and hams', 'الألوية والخلفية', 'hinge ham glute'], ['core', 'Core', 'الجذع', 'coreAE coreAR coreLat coreFlex carry'], ['power', 'Power', 'قوة انفجارية', 'power'], ['cardio', 'Cardio', 'كارديو', 'cardio'], ['neck', 'Neck', 'الرقبة', 'neck'], ['wu', 'Warm-up', 'إحماء'], ['mob', 'Mobility', 'مرونة'], ['st', 'Stretches', 'إطالات']];
const LIB_XK = { wu: 'w', mob: 'm', st: 's' };
function libIn(id, part) { if (!part || part === 'all') return true; const g = LIB_PARTS.find((x) => x[0] === part); if (!g) return true; return LIB_XK[part] ? !!XM[id] && XM[id].k.includes(LIB_XK[part]) : g[3].split(' ').includes(libPat(id)); }
const libPart = (id) => LIB_PARTS.find((g) => g[0] !== 'all' && libIn(id, g[0])) || LIB_PARTS[0];
/* main and helping muscles, for any kind of move */
function libMus(id) { const m = musclesOf(id); if (m && m.p.length) return m; const p = PAT_MUSC[libPat(id)]; return p ? { p: p[0], s: p[1] } : { p: [], s: [] }; }
const LIB_MUS_AR = { chest: 'الصدر', delts: 'الكتفان', triceps: 'الترايسبس', biceps: 'البايسبس', forearms: 'الساعدان', abs: 'البطن', obliques: 'الخصران', quads: 'الفخذ الأمامي', adductors: 'الفخذ الداخلي', shins: 'الظنبوب', traps: 'الترابيس', reardelts: 'الكتف الخلفي', upperback: 'أعلى الظهر', lats: 'الظهر العريض', lowerback: 'أسفل الظهر', glutes: 'الألوية', hams: 'العضلة الخلفية', calves: 'السمانة', hipflex: 'ثنيات الورك', neck: 'الرقبة' };
const libMusL = (id) => libMus(id).p.map((m) => LA(MUSC_NAME[m], LIB_MUS_AR[m])).join(LA(', ', '، '));
/* an active injury this move loads, whatever list the move comes from */
function libHit(id, set) { if (!set || !set.size) return null; const sk = typeof SK_NEW === 'object' && SK_NEW[id] ? String(SK_NEW[id][5] || '').split(',') : []; return [...((META[id] || {}).av || []), ...((XM[id] || {}).av || []), ...sk].find((j) => set.has(j)) || null; }

/* ---------- search ---------- */
const LIB_MUS_W = { chest: 'pec pecs pectoral صدر', delts: 'delt deltoid shoulder كتف اكتاف', triceps: 'tricep arm arms تراي ذراع', biceps: 'bicep arm arms باي ذراع', forearms: 'forearm grip wrist ساعد قبضة رسغ', abs: 'ab core stomach belly six pack بطن معدة', obliques: 'oblique side core waist جنب خصر', quads: 'quad thigh leg legs فخذ رجل ارجل', adductors: 'adductor inner thigh groin leg فخذ', shins: 'shin tibialis leg ساق', traps: 'trap trapezius ترابيز', reardelts: 'rear delt shoulder كتف', upperback: 'back rhomboid ظهر', lats: 'lat latissimus back wings ظهر لاتس مجنص', lowerback: 'low back spine erector ظهر قطنية', glutes: 'glute butt bum booty hip مؤخرة ارداف', hams: 'hamstring leg legs فخذ رجل ارجل', calves: 'calf leg legs ساق بطة', hipflex: 'hip flexor psoas ورك', neck: 'رقبة' };
const LIB_PAT_W = { hpush: 'push press horizontal push دفع ضغط', fly: 'fly flye flies flyes push فتح تفتيح', vpush: 'push press overhead press vertical push دفع ضغط علوي', lat: 'lateral raise side raise رفرفة رفع جانبي', hpull: 'pull row horizontal pull سحب تجديف', vpull: 'pull pulldown vertical pull سحب عقلة', rear: 'rear delt pull رفرفة خلفي', cuff: 'rotator cuff rotation كفة مدورة تدوير', tri: 'push extension تمديد', bi: 'pull curl ثني مرجحة', fore: 'grip forearm curl قبضة', squat: 'squat legs leg سكوات قرفصاء', lunge: 'lunge single leg unilateral split اندفاع لانج', quad: 'leg extension knee', hinge: 'hinge deadlift hip hinge posterior chain رفعة ديدليفت', ham: 'leg curl ثني الرجل', glute: 'bridge hip thrust هيب ثرست جسر', calf: 'calf raise رفع السمانة', tib: 'tibialis raise', abd: 'abduction abductor تبعيد', add: 'adduction adductor تقريب', shrug: 'shrug هز الكتف', carry: 'carry walk loaded carry strongman حمل مشي', coreAE: 'core plank anti extension جذع بلانك', coreAR: 'core rotation anti rotation جذع دوران', coreLat: 'core side جذع جانبي', coreFlex: 'core crunch sit up جذع كرنش', cardio: 'cardio conditioning hiit endurance fat burn كارديو لياقة حرق', power: 'power explosive plyometric plyo hiit انفجاري قوة', neck: 'neck رقبة', hipf: 'hip flexor knee raise ورك' };
const LIB_KIND_W = { w: 'warm up warmup activation drill احماء تسخين', m: 'mobility flexibility drill rehab مرونة حركة', s: 'stretch stretching flexibility cool down yoga اطالة اطالات تمدد' };
const LIB_SPLIT = /(push|pull|chin|step|sit|kick|dead|cross|face|lay|walk|warm|kettle|dumb|bar|get|clean)(ups?|downs?|backs?|overs?|lifts?|outs?|bells?)(?=\s|$)/g;
/* one plain form for typing: no accents, hyphens or Arabic article, alif and ya in one shape */
const libNorm = (s) => srNorm(s).replace(/[\u064B-\u0655\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[^a-z0-9\u0600-\u06FF]+/g, ' ').replace(/(^|\s)(?:وال|بال|كال|لل|ال)(?=[\u0600-\u06FF]{2})/g, '$1').trim();
const libOne = (w) => (/^[a-z]{2,}s$/.test(w) && !w.endsWith('ss') ? w.slice(0, -1) : w);
const libWords = (s) => { const n = libNorm(s); return ' ' + n + ' ' + libNorm(String(s).replace(/-/g, '')) + ' ' + n.replace(LIB_SPLIT, '$1 $2') + ' '; };
const LIB_HAY = {};
function libHay(id) {
  const e = E[id], h = LIB_HAY[id]; if (h && h.raw === e.n) return h; const M = libMus(id), k = libKit(id), x = XM[id], p = libPart(id), ar = AR[e.n] || trText(e.n);
  const mus = (l) => l.map((m) => MUSC_NAME[m] + ' ' + LIB_MUS_AR[m] + ' ' + LIB_MUS_W[m]).join(' ');
  return (LIB_HAY[id] = { raw: e.n, n: libNorm(e.n), name: libWords([e.n, ar, MV_ALSO[id] || '', /\b(snatch|clean|jerk)\b(?!-grip)/i.test(e.n) ? 'olympic lift weightlifting رفع اولمبي' : '', /romanian/i.test(e.n) ? 'rdl' : ''].join(' ; ')), kit: libWords(k.join(' ')), main: libWords([mus(M.p), LIB_PAT_W[libPat(id)] || '', p[1], p[2], x ? [...x.k].map((c) => LIB_KIND_W[c]).join(' ') : '', (x && x.tg) || ''].join(' ; ')), help: libWords(mus(M.s)) });
}
const libHas = (hay, w) => (/^[a-z0-9]/.test(w) ? hay.includes(' ' + w) : hay.includes(w));
/* the move people mean by a short name that fits dozens */
const LIB_TOP = { bbBench: 'bench press|bench|flat bench', bbSquat: 'squat|back squat', bbDeadlift: 'deadlift', ohp: 'overhead press|military press|shoulder press|ohp', bbRDL: 'rdl|romanian deadlift', bbRow: 'row|bent over row', hipThrust: 'hip thrust', pullup: 'pull up|pullup', pushup: 'push up|pushup', bbCurl: 'curl|biceps curl|bicep curl', walkLunge: 'lunge|lunges', plank: 'plank', wideLat: 'pulldown|pull down|lat pulldown' };
/* how well a move answers the words: 0 is its exact name, 5 only its helping muscles; null is no match */
function libScore(id, q, words) {
  if (libHay(id).n === q || (LIB_TOP[id] && LIB_TOP[id].split('|').includes(q))) return 0;
  const h = libHay(id), whole = (x) => words.every((w) => (/^[a-z0-9]/.test(w) ? x.includes(' ' + w + ' ') || x.includes(' ' + w + 's ') || x.includes(' ' + w + 'es ') : x.includes(w))), all = (...hs) => words.every((w) => hs.some((x) => libHas(x, w)));
  const n = whole(h.name), m = whole(h.main) && h.main.includes(words.join(' ')), k = MV_KIT[id] !== 'bench' && whole(h.kit);
  if (k || (n && m)) return 1; if (m) return 1.5; if (n) return 2; if (all(h.name) || all(h.kit)) return 2.5; if (all(h.name, h.kit)) return 3;
  return all(h.name, h.kit, h.main) ? 4 : all(h.name, h.kit, h.main, h.help) ? 5 : null;
}
/* the best known moves first: main lifts, then the rest of the first library, then everything else */
const libRank = (id) => { const m = META[id]; return m && m.main && !m.x ? 0 : m && !m.x ? 1 : m && m.main ? 2 : !XM[id] || m ? 3 : 4; };
const LIB_KO = ['bb', 'db', 'mach', 'cable', 'smith', 'kb', 'bw', 'bench', 'box', 'bar', 'band'], libKo = (id) => { const i = LIB_KO.indexOf(MV_KIT[id]); return i < 0 ? 99 : i; };
/* the moves for these words, part of the body and equipment, best first. opts.first puts some on top */
function libFind(q, part, kit, opts = {}) {
  const s = libNorm(q), words = s.split(' ').filter(Boolean).map(libOne), g = LIB_EQG.find((x) => x[0] === (kit || '')), ks = g && g[3] ? g[3].split(' ') : null, sc = {};
  const l = Object.keys(E).filter((id) => { if (id === 'rampUp' || E[id].gone || !libIn(id, part) || (ks && !ks.includes(MV_KIT[id])) || (opts.ok && !opts.ok(id))) return false; sc[id] = words.length ? libScore(id, s, words) : 9; return sc[id] !== null; });
  const nm = {}, name = (id) => nm[id] || (nm[id] = trText(E[id].n)), f = opts.first || (() => 0);
  const seen = new Set();
  return l.sort((a, b) => (sc[a] === 0 ? 0 : 1) - (sc[b] === 0 ? 0 : 1) || f(b) - f(a) || sc[a] - sc[b] || libRank(a) - libRank(b) || libKo(a) - libKo(b) || name(a).localeCompare(name(b))).filter((id) => { const k = E[id].n + MV_KIT[id]; if (seen.has(k)) return false; seen.add(k); return true; });
}

/* ---------- the same two rows of filters in every picker ---------- */
const libBar = (rows, on, act, cls) => `<div class="cxscroll ${cls || ''}" data-raw>${rows.map((x) => `<button class="${x[0] === on ? 'on' : ''}" aria-pressed="${x[0] === on}" data-a="${act}" data-v="${x[0]}">${esc(LA(x[1], x[2]))}</button>`).join('')}</div>`;
const libFilters = (part, kit, aPart, aKit, parts) => libBar(parts || LIB_PARTS, part || 'all', aPart) + libBar(LIB_EQG, kit || '', aKit, 'kit');
/* keeps both rows where they were after a redraw */
function libKeep(draw) { const pn = document.getElementById('panel'), x = [...pn.querySelectorAll('.cxscroll')].map((e) => e.scrollLeft), y = pn.scrollTop; draw(); [...pn.querySelectorAll('.cxscroll')].forEach((e, i) => { e.scrollLeft = x[i] || 0; }); pn.scrollTop = y; }
const LIB_PAGE = 60;
const libMore = (n, lim, act) => (n > lim ? `<button class="cta ghost" data-a="${act}" data-raw>${esc(LA(`Show ${Math.min(LIB_PAGE, n - lim)} more of ${libN(n - lim)}`, `أظهر ${Math.min(LIB_PAGE, n - lim)} من ${libN(n - lim)}`))}</button>` : '');

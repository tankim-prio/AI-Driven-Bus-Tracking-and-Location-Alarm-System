# AI-Driven Bus Tracking and Location Alarm System

**Version 3.0 • Consolidated Master Specification**

Never Miss Your Bus. Never Miss Your Stop.

Claude: Read all 48 parts before implementation. Part 47 contains the execution instructions. Resume from the last verified checkpoint only within authorized scope.

সমস্ত উদাহরণ কাল্পনিক। পুনরাবৃত্ত বিষয় সংহত করে সাজানো হয়েছে।

### Reading guide

01–05   Vision, previous system & architecture

06–16   Student journey, tracking, alarms & boarding

17–22   Driver, admin, fare, traffic & assistant

23–30   Research, mathematics, dataset & evaluation

31–40   Engineering, security, budget, GitHub & tests

41–46   Roadmap, journal plan, rules & status

47–48   Claude execution prompt & final decisions

## PART 01 — Project identity and vision

AI-BTLAS • Intelligent Transportation System • Artificial Intelligence, Machine Learning ও Intelligent Mobility। বিশ্ববিদ্যালয়ের Student, Driver ও Admin একই Android অ্যাপ ব্যবহার করবেন। Admin-এর জন্য অতিরিক্ত Web Dashboard থাকবে। পরে iOS ও সাধারণ যাত্রী সমর্থন বিবেচ্য।

React Native + TypeScript, Python FastAPI, PostgreSQL + PostGIS। বাংলা ও ইংরেজি ইন্টারফেস, ইংরেজি গবেষণাপত্র। লক্ষ্য স্বল্প খরচ, নিজস্ব সার্ভার, ওপেন সোর্স এবং পুনরায় যাচাইযোগ্য গবেষণা। Q1/Q2 প্রকাশনা লক্ষ্য, নিশ্চয়তা নয়।

To develop an intelligent, reliable, personalized and cost-efficient transportation system that helps passengers catch the right bus, reach their destination on time and travel with minimal uncertainty through real-time mobility intelligence and adaptive decision-making.

বাস নির্বাচন, আগমনের সময়, ট্রাফিক, অ্যালার্ম, ওঠা যাচাই, গন্তব্য সতর্কতা ও ভাড়ার কাজ যথাসম্ভব স্বয়ংক্রিয় করুন। গবেষক যেন পদ্ধতি, নিরাপদ ডেটা, কোড ও পরীক্ষার ফল পুনরায় যাচাই করতে পারেন।

আমি কোথা থেকে উঠব? কোথায় যাব? কখন পৌঁছাতে হবে? এই তিনটি উত্তর থেকে প্রস্তাবিত যাত্রা দেখাবে। ব্যবহারকারী নিজে বাস নির্বাচন ও পরিবর্তন করতে পারবেন।

শিক্ষার্থী কোথা থেকে উঠবেন, কোথায় যাবেন ও কখন পৌঁছাতে হবে জানাবেন। উপযুক্ত বাস, প্রস্তুতি ও বের হওয়ার সময়, লাইভ ট্র্যাকিং, আগমন, বোর্ডিং, যাত্রীসংখ্যা, ট্রাফিক, ভাড়া, গন্তব্যে সতর্কতা ও ডিজিটাল সারাংশ এক যাত্রায় যুক্ত হবে। প্রাতিষ্ঠানিক ব্যবহারে যাত্রীর subscription শূন্য। মানবকেন্দ্রিক AI ও geospatial computing সহায়ক ক্ষেত্র।


## PART 02 — Project background and existing system

https://github.com/tankim-prio/Bus-Tracking-And-Alarming-Location-System

আগের GPS/IoT পরিকল্পনা ও Flutter/Dart কোডে আলাদা Passenger ও Driver app, Firebase Auth ও Realtime Database, Google Maps, nearby driver, GPS sharing, ride request, basic ETA, driver notification, fare, trip history ও rating ছিল। প্রাথমিক পরিদর্শনে ride-sharing logic দেখা গেছে।

Partial • পুরোনো GitHub review ও preliminary literature review। আগের পরিদর্শনে Flutter snapshot 2e27cb6-এ car, CNG ও bike, আলাদা apps, fare-এ distance-এর বদলে duration ও client-side server token পাওয়া গেছে। পুরোনো secret ব্যবহার নয়। মালিক যাচাই করে সক্রিয় leaked credential বাতিল করবেন।

নতুন কোডে scheduled bus, unified roles, Kotlin alarms, probabilistic ETA, multisensor verification, React admin, versioned fare ও গবেষণা pipeline আনুন। পুরোনো repo অক্ষত রাখুন। কোড পুনর্ব্যবহারে license ও security review করুন।


## PART 03 — Real-world problem statement

শিক্ষার্থী

বাস কোথায় ও কখন আসবে জানা যায় না। আগে এলে বাস মিস হয়, দেরি হলে অপেক্ষা বাড়ে। যানজটে পরীক্ষা বা ক্লাস মিস হতে পারে। ফোন বা অন্য কাজে ব্যস্ত থাকলে বাস চলে যায়। ঘুমিয়ে পড়লে গন্তব্য মিস হয়। সিট ও ভাড়ার তথ্য অস্পষ্ট। দুর্বল GPS বা ইন্টারনেটে ভুল তথ্য আসে।

চালক

কোন স্টপে কতজন অপেক্ষা করছেন ও নামবেন, মোট যাত্রী কতজন, একই ব্যক্তি পুনরায় উঠেছেন কি না বোঝা কঠিন। রুট, সময়সূচি, বিকল্প রাস্তা, ভাড়া সংগ্রহ এবং জরুরি যোগাযোগ পরিচালনায় সমস্যা হয়।

প্রশাসন

সব বাসের লাইভ অবস্থা, যাত্রীসংখ্যা, নির্ভরযোগ্য ইতিহাস, অতিরিক্ত বাসের প্রয়োজন, চালক ও বাসের কার্যকারিতা, ভাড়ার স্বচ্ছ হিসাব এবং পরিকল্পনার বিশ্লেষণ একসঙ্গে পাওয়া যায় না।

গবেষণার ছয়টি সমস্যা

১. অনিশ্চিত GPS থেকে নির্ভরযোগ্য আগমনকাল অনুমান।

২. ব্যক্তিগত প্রস্তুতি ও আচরণ অনুযায়ী অ্যালার্ম।

৩. বাস মিস ও গন্তব্যে দেরির যৌথ ঝুঁকি।

৪. বাড়তি হার্ডওয়্যার ছাড়াই যাত্রী শনাক্তকরণ।

৫. ব্যাটারি, নেটওয়ার্ক ও সার্ভারের দক্ষ ব্যবহার।

৬. সীমিত অবকাঠামোতেও যাত্রীকে সময়মতো কার্যকর সিদ্ধান্ত দিতে পারা।

সহজ UI না থাকলে প্রযুক্তিতে অনভ্যস্ত শিক্ষার্থী সমস্যায় পড়েন। চালকের জন্য চলন্ত অবস্থায় জটিল মিথস্ক্রিয়া ঝুঁকিপূর্ণ।

How can a reliability-aware, personalized and deadline-sensitive intelligent alerting system reduce missed-bus incidents, excessive passenger waiting and late arrivals under uncertain GPS, variable traffic and intermittent network conditions?


## PART 04 — Core project objectives

সাশ্রয়ী ও নির্ভরযোগ্য AI-চালিত পরিবহন সেবা দিয়ে পরিকল্পনা থেকে বাস ধরা, যাত্রাপথ পর্যবেক্ষণ ও গন্তব্যে পৌঁছানো সহজ করা।

OBJ-01 • Real-time vehicle tracking

OBJ-02 • AI arrival prediction

OBJ-03 • Personalized multi-stage alarm

OBJ-04 • Automatic destination alarm

OBJ-05 • Deadline-aware planning

OBJ-06 • Intelligent boarding detection

OBJ-07 • Duplicate prevention

OBJ-08 • Accurate passenger count

OBJ-09 • Dynamic fare management

OBJ-10 • Traffic intelligence

OBJ-11 • Intelligent route recommendation

OBJ-12 • Centralized administration

OBJ-13 • AI transport assistant

OBJ-14 • Battery-efficient tracking

OBJ-15 • Low-bandwidth operation

OBJ-16 • Privacy-preserving processing

OBJ-17 • Professional cybersecurity

OBJ-18 • Low-cost infrastructure

OBJ-19 • Google Play readiness

OBJ-20 • Reproducible research


## PART 05 — Complete system architecture

একটি অ্যাপ থেকে Secure Login। Backend অনুমোদিত Role অনুযায়ী Student-কে Journey Planning ও Tracking, Driver-কে Navigation ও Trip Management, Admin-কে Monitoring ও Analytics দেবে। তিনটি অংশ একই কেন্দ্রীয় Backend ব্যবহার করবে।

Student বিশ্ববিদ্যালয়ের অনুমোদিত পরিচয় দিয়ে নিবন্ধন করবেন। কর্তৃপক্ষ Driver যাচাই করবে। Admin নিয়ন্ত্রিতভাবে তৈরি হবে। কেউ নিজে Driver বা Admin হতে পারবেন না। ভবিষ্যতে সাধারণ Passenger Account সম্প্রসারণযোগ্য।

React Native থেকে Kotlin GPS, Bluetooth, alarm ও vibration পরিচালনা করবে। Mobile ও React Admin একই FastAPI-তে যুক্ত হবে। Auth, Trip, Fare, AI ও WebSocket মডিউল PostgreSQL/PostGIS ব্যবহার করবে। গবেষণার নিয়ন্ত্রিত export থেকে training, validation, approval এবং versioned deployment।

প্রতি বাস ও স্টপের prediction ভাগ করে দিন। শিক্ষার্থী শুধু নির্বাচিত বাসের stream পাবেন। প্রয়োজন হলে ব্যক্তিগত সময় ফোনে হিসাব করুন। প্রতি GPS update-এ পুনরায় মডেল train নয়। প্রথমে modular backend, প্রয়োজনে পরে আলাদা service।

Modular monolith, central API, shared database, role-based access, event-based trips, offline recovery, privacy by design, model versions, automated tests ও reproducible research। বাধ্যতামূলক paid API নয়।


```mermaid
flowchart TD
Mobile --> Login
Login --> Student
Login --> Driver
Login --> Admin
Student --> API
Driver --> API
Admin --> API
WebAdmin --> API
API --> AI
API --> Tracking
API --> Fares
API --> Security
AI --> Database
Tracking --> Database
Fares --> Database
Security --> Database
Database --> Research
Research --> Evaluation
```

## PART 06 — User account and authentication

Splash → ভাষা → onboarding → login বা registration → বিশ্ববিদ্যালয় → account verification → role verification → dashboard।

প্রয়োজনমতো নাম, Student ID, বিশ্ববিদ্যালয়, বিভাগ, ইমেইল, ফোন, প্রোফাইল ছবি, পছন্দের বাস রুট, ওঠার জায়গা, গন্তব্য, ঐচ্ছিক জরুরি যোগাযোগ, অ্যালার্ম ও ভাষা। অপ্রয়োজনীয় ব্যক্তিগত তথ্য সংগ্রহ নয়।

Student batch, password ও confirm password। অনুমোদিত Driver-এর নাম, employee ID, ফোন, প্রতিষ্ঠান, বাস, রুট, verification ও account status। সাধারণ নিবন্ধন থেকে Admin নিয়োগ নিষিদ্ধ।

Login, logout, forgot/reset password, session list, অন্য ডিভাইস থেকে logout, account verification, admin MFA, suspension ও deletion request। paid SMS এড়াতে university email, SSO বা অনুমোদিত যাচাই।


## PART 07 — Student application

হেডারে Profile, University Logo, Notifications। From, To, Preferred Time দিয়ে যাত্রা খোঁজা। এরপর নির্বাচিত বাস, বড় ইন্টার‌্যাক্টিভ মানচিত্র, সম্ভাব্য আগমন ও বিলম্বের ঝুঁকি, চারটি অ্যালার্ম, খালি সিট, Track, Cancel, SOS। নিচে Home, Map, Trips, AI Chat, Profile।

নাম, greeting, বর্তমান অবস্থান, favourite route, upcoming journey, search bus, live status, AI recommendation ও emergency button। প্রতিটি অবস্থায় একটি প্রধান action।


## PART 08 — Intelligent journey planning

যাত্রার তারিখ, From, To, pickup time, deadline, early margin, journey purpose, alarm, preferred bus ও repeat। Class, examination, interview, office, meeting, university event, return home, personal বা other। Auto-suggestion, map, GPS, saved place, favourite stop, university gate ও previous journey থেকে বাছাই। অননুমোদিত স্থানে কাছের বৈধ স্টপ প্রস্তাব।

চিটাগাং রোড থেকে গাউসিয়া। পছন্দের সময় সকাল ৯টা। পরীক্ষা ১০টা ৩০, ১৫ মিনিট আগে পৌঁছাতে হবে। অর্থাৎ লক্ষ্য ১০টা ১৫। Examination Journey ও Automatic Alarm সক্রিয়।

|বাস|ওঠার সময়|গন্তব্য ETA|উদাহরণ|
|---|---|---|---|
|01|08:30|09:40|আগেভাগে|
|02|08:45|09:55|প্রস্তাবিত|
|03|09:00|10:10|মাঝারি ঝুঁকি|
|04|09:15|10:35|বেশি ঝুঁকি|

রুটের দিক, স্টপের ক্রম ও চলতি দিনের ট্রিপ মিলিয়ে ফল দেখাবে। বাস বাছলেই চালকের কাছে ওই স্টপে অপেক্ষমাণ সংখ্যা বাড়বে। নির্বাচন বাতিল বা বাস বদলালে আগের গণনা সংশোধন হবে। অপেক্ষমাণ যাত্রীকে বাসে ওঠা হিসেবে গণনা করা যাবে না।

Bus 02 provides a greater safety margin before the examination. AI-এর পরামর্শ বদলানো যাবে। নির্বাচনে trip ID, interest, tracking, alarm ও admin update হবে। একাধিক বাসের জন্য একই যাত্রার waiting record সক্রিয় নয়।


## PART 09 — Real-time bus tracking

Driver smartphone GPS প্রথমে, পরবর্তীতে IoT adapter। Bus, trip, driver session, latitude, longitude, accuracy, speed, heading, recorded ও received timestamp, sequence, source, network status ও event ID পাঠান।

চলন্ত বাসের আইকন, বাস নম্বর ও প্রতিষ্ঠানের লোগো, রুট ও দিক, Pickup ও Destination Marker, অনুমতিসাপেক্ষে শিক্ষার্থীর অবস্থান, ট্রাফিক, গতি, বাকি পথ, ETA, GPS সময় ও নির্ভুলতা, তথ্যের নির্ভরযোগ্যতা, পরবর্তী স্টপ, Zoom ও Full Screen।

উদাহরণ • University Transport Bus 03, কাঁচপুর, বাকি ৩.২ কিমি, গতি ২৮ কিমি/ঘণ্টা, ETA ৮–১১ মিনিট, মাঝারি ট্রাফিক, ৩৮/৫০ যাত্রী, খালি ১২, GPS ৩ সেকেন্ড আগে, নির্ভরযোগ্যতা বেশি।

অতিক্রান্ত ও বাকি রুট, map rotation control। পরীক্ষার প্রাথমিক interval দূরে ১৫–৩০ সেকেন্ড, স্টপের পথে ৫–১০, কাছে ২–৫, স্থির ১৫–৩০, জরুরিতে প্রয়োজন অনুযায়ী, শেষে বন্ধ। মাঠপরীক্ষায় সমন্বয় করুন।


## PART 10 — Data reliability and no-fake-data policy

সঠিক route ও valid GPS-এ বয়স ≤১৫ সেকেন্ড এবং accuracy ≤৩০ মিটার হলে LIVE। মাঝারি বিলম্ব বা ত্রুটিতে DEGRADED। বয়স ৯০ সেকেন্ড ছাড়ালে STALE। accuracy ১০০ মিটারের বেশি বা route mismatch হলে UNKNOWN বা REVIEW। invalid point বাতিল। পুরোনো packet সর্বশেষ অবস্থান বদলাবে না। সব সীমা প্রাথমিক।

OFFLINE-এ last known timestamp, DEMO-তে আলাদা fixture ও label। traffic অনুপস্থিত হলে Unknown। GPS accuracy ও prediction confidence আলাদা। পুরোনো GPS থেকে arrival নয়। উদাহরণ • Last GPS update was received 3 minutes ago. Live arrival prediction is temporarily unavailable.


## PART 11 — Advanced multi-stage smart alarm

|ধাপ|সময়|ফোনে কী হবে|
|---|---|---|
|১|১৫ মিনিট আগে|প্রস্তুতির রিমাইন্ডার|
|২|১০ মিনিট আগে|শব্দসহ নোটিফিকেশন|
|৩|৫ মিনিট আগে|জোরালো শব্দ ও ভাইব্রেশন|
|৪|বাস পৌঁছালে|বারবার শব্দ ও ভাইব্রেশন|

সময় পরিবর্তনযোগ্য। Manual, Automatic AI, Examination, Silent Vibration, Sound and Vibration, Repeating Journey ও Destination Mode। নিয়ন্ত্রণে I Have Boarded, Snooze, Cancel Journey, Missed Bus, Stop Alarm ও Report Incorrect Alert।

ETA বদলালে ভবিষ্যৎ ধাপ পুনর্নির্ধারণ করুন। trip, user ও stage দিয়ে পুনরাবৃত্তি ঠেকান। নিশ্চিত বাস আগমন ছাড়া চতুর্থ অ্যালার্ম নয়। ওঠা, বাতিল, Stop বা বাস চলে যাওয়ার পর বন্ধ হবে। নিরাপদ সময়সীমা ও ফোনের সেটিং মানুন। অ্যাপ বন্ধ বা অনুমতি অনুপস্থিতিতে সফল ডেলিভারি ধরে নেবেন না।

Daily বা selected weekdays, tone, snooze duration ও personal preparation time। ৯টা বদলে ৯:২০ হলে ভবিষ্যৎ ধাপ সরবে। আগে এলে জরুরি প্রযোজ্য ধাপ একবার দিন। Arrival-এর জন্য সঠিক stop, fresh GPS ও confirmed dwell বা driver event চাই। ETA শূন্য যথেষ্ট নয়।

Your selected bus has arrived at Chittagong Road. Please board Bus 03. বাসের নাম, নম্বর, অবস্থান ও status দেখান। শব্দ বন্ধ করা boarding নয়। verified boarding, stop, cancel, missed confirmation, bus departure, trip cancellation বা safe timeout-এ বন্ধ।

Kotlin scheduling, local notifications, channels, vibration, persistent state, active-trip synchronization ও অনুমোদিত reboot recovery। Permission, location, sound, vibration, background capability, test alarm ও battery restriction যাচাই। force-stop বা permission বন্ধে নিশ্চয়তা নয়। OS bypass নিষিদ্ধ।


## PART 12 — Personalized AI alarm

সম্মতি নিয়ে historical walking time, speed, preparation, alarm response delay, successful ও missed boarding, snooze, safety margin, day/time এবং stop distance ব্যবহার করুন। নতুন ব্যবহারকারীকে জিজ্ঞেস করা প্রস্তুতি, আনুমানিক হাঁটা ও default margin দিয়ে শুরু। শেখা reset বা disable করা যাবে।

|যাত্রী|প্রস্তুতি|হাঁটা|সুরক্ষা|মোট মিনিট|
|---|---|---|---|---|
|A|২|৩|২|৭|
|B|৫|৭|৩|১৫|
|C|৮|১০|৪|২২|

## PART 13 — Deadline-aware journey planning

পরীক্ষা, class, interview, office, meeting, university event বা custom deadline। ETA, walking, preparation, travel, traffic uncertainty, বর্তমান ও ঐতিহাসিক delay, early margin, alternative ও reliability দিয়ে boarding ও conditional late risk হিসাব করুন।

|বাস|সময়|Miss risk|Late risk|
|---|---|---|---|
|01|08:30|60%|3%|
|02|08:45|10%|8%|
|03|09:00|2%|35%|
|04|09:15|1%|70%|

কাল্পনিক উদাহরণে Bus 02 ভারসাম্যপূর্ণ। বাস্তব ঝুঁকি দেখানোর আগে calibration আবশ্যক। নিরাপদ বিকল্প না থাকলে তা বলুন।


## PART 14 — Automatic passenger boarding detection

চায়ের দোকানে অপেক্ষা, পাশাপাশি দুই বাস, পাশ দিয়ে হাঁটা, অন্য বাসে ওঠা, সাময়িক exit বা দুর্বল GPS-এ শুধু দূরত্ব যথেষ্ট নয়। verified ID, trip, GPS, Bluetooth LE, motion, speed ও route matching মিলিয়ে দেখুন।

Waiting → Near Bus → Probable Boarding → Confirmed → Temporary Exit → Reboarding → Confirmed → Completed। অনিশ্চিত হলে Waiting, বাতিলে Cancelled, যাচাইকৃত ব্যর্থতায় Missed Bus।

প্রথমে trip-specific QR, যাচাই করা account, server validation, manual confirmation ও unique journey। sensor classification shadow mode-এ চলবে। স্বাধীন প্রমাণ ছাড়া automatic fare নয়।


```mermaid
flowchart TD
Waiting --> NearBus
Waiting --> Cancelled
Waiting --> Missed
NearBus --> Probable
Probable --> Confirmed
Probable --> Waiting
Confirmed --> TemporaryExit
Confirmed --> Completed
TemporaryExit --> Confirmed
TemporaryExit --> Completed
```

## PART 15 — Duplicate passenger prevention

Selected Bus ID, Student ID, Trip ID, GPS, Bluetooth proximity, একই দিকে চলা, গতি ও সময় মিলিয়ে যাচাই। শুধু পাশে দাঁড়ানো যথেষ্ট নয়। অনিশ্চিত হলে QR বা অনুমোদিত Manual Verification। নিশ্চিত হলে Pickup Alarm বন্ধ, waiting কমবে, onboard বাড়বে, seat count বদলাবে, ওঠার জায়গা সংরক্ষণ, Journey Tracking ও Destination Alarm শুরু।

Student ID + Trip ID + Boarding Session দিয়ে যাত্রা শনাক্ত করুন। IP পরিচয় নয়। একই ট্রিপের পুনঃপ্রবেশ একই যাত্রায় যুক্ত হবে। অনুরোধ পুনরায় এলে দ্বিতীয়বার সংখ্যা বা ভাড়া বাড়বে না।

|ঘটনা|স্বতন্ত্র যাত্রী|বাসে আছেন|
|---|---|---|
|প্রথমবার উঠেছেন|১|১|
|সাময়িকভাবে নেমেছেন|১|০|
|আবার উঠেছেন|১|১|
|যাত্রা শেষ|১|০|

Journey ID ও Event ID আলাদা। একই QR পুনরায় scan করলে ১/১ অপরিবর্তিত। এক student ও trip-এ এক journey, বহু event। atomic transaction, idempotent payment, terminal status রক্ষা ও authorized adjustment-এর audit বাধ্যতামূলক।


## PART 16 — Destination alarm and journey completion

৩ কিমিতে Reminder, ১ কিমিতে শব্দ, ৫০০ মিটারে শব্দ ও ভাইব্রেশন, গন্তব্যে Arrival Alarm। সময় বা দূরত্ব পরিবর্তনযোগ্য। পাশাপাশি রাস্তা থেকে ভুল সতর্কতা ঠেকাতে Route Progress, Direction ও Stop Order মিলিয়ে দেখুন।

কাল্পনিক রসিদ • Bus 03, চিটাগাং রোড থেকে গাউসিয়া, 09:02–10:04, ৬২ মিনিট, ২০ কিমি, ৳২৫, Verified। Done, Receipt, Feedback, Report Issue থাকবে। গন্তব্যে পৌঁছানো, নেমে যাওয়া ও টাকা দেওয়ার প্রমাণ আলাদা।

Current speed, GPS accuracy ও actual stop arrival-ও মিলান। Download Receipt, Journey History, Report Issue ও Rate Journey দিন।


## PART 17 — Driver application

নাম, বাস ও registration number, route, departure, trip status, location, next stop, waiting, onboard, available, GPS ও network দেখান। Start, Pause, Resume, End, route problem, breakdown ও SOS।

বড় বোতাম, পরিষ্কার মানচিত্র, চলন্ত অবস্থায় সীমিত স্পর্শ। জটিল কাজ গাড়ি থামিয়ে সম্পন্ন করতে হবে।

|ID|কাজ|
|---|---|
|DR-01–03|Secure Login, Assigned Bus, Assigned Route|
|DR-04–06|Daily Schedule, Start Trip, End Trip|
|DR-07–09|Automatic GPS Sharing, Live Navigation, Turn-by-Turn Direction|
|DR-10–12|Voice Guidance, Waiting Count, Onboard Count|
|DR-13–15|Expected Drop-off, Fare Collection, Breakdown Report|
|DR-16–18|Emergency SOS, Trip History, AI Assistance|

### চালকের মানচিত্র

বর্তমান অবস্থান, পরবর্তী স্টপ, মোড়ের দূরত্ব, ডান বা বাম নির্দেশনা, সম্ভাব্য যানজট ও অপেক্ষমাণ সংখ্যা দেখাবে।

|স্টপ|অপেক্ষমাণ|নামবেন|
|---|---|---|
|চিটাগাং রোড|৫|০|
|কাঁচপুর|৭|২|
|মদনপুর|৩|৪|
|গাউসিয়া|২|১২|

ভয়েস নির্দেশনার উদাহরণ • সামনে ৩০০ মিটার পরে বামে মোড় নিন। পরবর্তী স্টপেজে পাঁচজন শিক্ষার্থী অপেক্ষা করছেন।

Start Trip থেকে অনুমোদিত বাসের GPS পাঠানো শুরু। End Trip-এ বন্ধ। বাস বিকল হলে Admin ও সংশ্লিষ্ট শিক্ষার্থীদের জানিয়ে বিকল্প ট্রিপ দেখান। SOS পাঠানো আর কর্তৃপক্ষ গ্রহণ করা আলাদাভাবে দেখান।

Start-এ active session, live marker ও stream। End-এ tracking বন্ধ, reconciliation, fare summary ও archived trip। চলন্ত অবস্থায় payment edit, লম্বা form ও complex chat সীমিত।


## PART 18 — Admin dashboard

Mobile ও full web। sidebar-এ Active Trips, Revenue Analytics, Traffic Analytics, AI Insights ও User Permissions-সহ নিচের সব মডিউল।

৫,০০০ নিবন্ধিত শিক্ষার্থী, ৩৫ চালক, ৩০ বাসের ২৪টি সক্রিয় ও ৬টি অফলাইন। অপেক্ষমাণ ১৫২, বাসে ৮৭৫, খালি আসন ৩২৫, সম্পন্ন ট্রিপ ৪৮, দেরিতে ৪ বাস, জরুরি সতর্কতা ০।

### মডিউল

Overview ও Live Fleet Tracking। Student, Driver, Vehicle, Route, Bus Stop, Schedule, Trip, Passenger, Fare Policy ও Payment Management। Emergency Center, Complaint ও Maintenance Management। AI Analytics, Research Analytics, Reports, Export, Security, Audit Logs ও Settings।

### লাইভ ফ্লিট

সবুজ স্বাভাবিক, নীল স্টপে, হলুদ দেরি, কমলা যানজট, লাল জরুরি, ধূসর অফলাইন বা অজানা। রঙের সঙ্গে নাম ও চিহ্ন। প্রতিটি মার্কারে বাস নম্বর। খুললে রেজিস্ট্রেশন, লোগো, চালক ও অনুমোদিত যোগাযোগ, রুট, গতি, যাত্রী ও খালি আসন, ছাড়ার সময়, ETA, অগ্রগতি, ভাড়া ও GPS নির্ভরযোগ্যতা।

### রিপোর্ট

দৈনিক ও মাসিক যাত্রী, রুটভিত্তিক চাহিদা, স্টপভিত্তিক ওঠা ও নামা, অনুমোদিত যাত্রা ইতিহাস, চালকের কার্যকারিতা, বাস ব্যবহার, ব্যস্ত সময়, আদায় ও বকেয়া, Traffic Heatmap, AI Accuracy, বাস মিস ও Alarm Success। তারিখ, বাস, রুট, চালক ও অনুমোদিত শিক্ষার্থী দিয়ে ফিল্টার। PDF, CSV, Excel রপ্তানি। ব্যক্তিগত রপ্তানিতে অনুমতি ও Audit Log আবশ্যক।

Student add, edit, verify, suspend, reactivate, অনুমোদিত history ও fare dispute review। Vehicle-এ নাম, নম্বর, registration, type, manufacturer, model, colour, capacity, driver, logo, status, maintenance ও প্রয়োজনীয় fitness expiry। Map থেকে route, stop order, inbound/outbound, distance, alternatives ও schedule। Missing GPS, prediction, model performance, data quality, revenue comparison ও institution filter রাখুন।


## PART 19 — Smart fare and payment

যানের প্রযোজ্য শ্রেণি, প্রতি কিলোমিটারের হার, ন্যূনতম ভাড়া, শিক্ষার্থী ছাড়, নির্দিষ্ট রুট ভাড়া, বিশ্ববিদ্যালয়ের ভর্তুকি, কার্যকর তারিখ, উৎস ও অনুমোদনকারী রাখুন। প্রযোজ্য সরকারি বা বিশ্ববিদ্যালয় নীতি Admin যাচাই করে প্রকাশ করবেন। নির্ভরযোগ্য উৎস থাকলে ভবিষ্যতে Automatic Import। পুরোনো রসিদে আগের সংস্করণ অপরিবর্তিত থাকবে।

নিশ্চিত ওঠা ও নামার স্টপের মধ্যকার অনুমোদিত রুট দূরত্ব ব্যবহার করুন। পুরোনো Flutter প্রকল্পের মতো দূরত্বের স্থানে সময় ব্যবহার করা যাবে না। স্টপ অনিশ্চিত হলে পর্যালোচনায় পাঠান। Student, Driver ও Admin একই লেনদেন দেখবেন।

|অবস্থা|অর্থ|
|---|---|
|Unpaid|পরিশোধ হয়নি|
|Payment Claimed|যাত্রী পরিশোধের কথা জানিয়েছেন|
|Verified|অনুমোদিত ব্যক্তি নিশ্চিত করেছেন|
|Waived|অনুমোদিত ছাড়|
|Sponsored|বিশ্ববিদ্যালয় বহন করছে|
|Disputed|আপত্তি আছে|

### প্রথম সংস্করণ

Cash record ও verification। একই লেনদেন পুনরায় জমা হলেও একবার গণনা হবে। সরাসরি আর্থিক Gateway পরবর্তী পর্যায়ে বিবেচ্য।

Base = approved distance in km × rate. Discounted = base × (1 − discount fraction). উদাহরণ ২০ কিমি × ৳২.৫০ = ৳৫০। ৫০% ছাড়ে ৳২৫। এটি সরকারি হার নয়। policy ID, route, expiry, approval, rounding ও adjustment history রাখুন।


## PART 20 — Traffic intelligence and route optimization

চার বাসে স্বাভাবিক বনাম বর্তমান গতি ৩৫/৭, ৩২/৫, ৩৮/৯ ও ৩৪/৬ কিমি/ঘণ্টা হলে সম্ভাব্য ধীরগতি। stop dwell, signal, boarding, construction, weather থাকলে, সময়, sample size ও freshness বিবেচ্য।

Free Flow, Moderate, Heavy, Severe অথবা Unknown। historical duration, speed, alternative roads, road restrictions, mandatory stops, pickup, safety ও deadline মিলিয়ে route প্রস্তাব। প্রয়োজনীয় stop বাদ দেওয়া নিষিদ্ধ। পরিবর্তনে কর্তৃপক্ষের অনুমোদন।


## PART 21 — AI chat assistant

|ব্যবহারকারী|উদাহরণ প্রশ্ন|
|---|---|
|Student|বাস কোথায়? কতক্ষণ লাগবে? ভাড়া কত? সিট কোথায় খালি? সাড়ে দশটার পরীক্ষায় কোন বাস ধরব?|
|Driver|সামনে কতজন অপেক্ষা করছেন? আজ কয়টি ট্রিপ হলো? আদায় কত? রাস্তায় জ্যাম আছে?|
|Admin|আজ কতজন যাত্রী? ব্যস্ততম রুট, সবচেয়ে দেরির বাস, অতিরিক্ত বাসের প্রয়োজন ও prediction accuracy কত?|

অনুমোদিত Backend Function থেকে বাংলা বা ইংরেজিতে উত্তর। উৎসের সময় দেখান। তথ্য নেই বলার সুযোগ রাখুন। প্রথমে intent-based assistant। Generative chatbot ঐচ্ছিক। ব্যবহারকারীর নির্দেশে role বদল বা সরাসরি database write নয়।

অতিরিক্ত প্রশ্নে পরের বাস, alarm readiness, missed bus recovery ও driver route। ভাষা ও intent → role check → অনুমোদিত API → verified data → timestamp-সহ উত্তর। বাংলা ও ইংরেজি keyword, intent, template, প্রয়োজনে ছোট local model। credential access বা বানানো উত্তর নয়।


```mermaid
flowchart TD
Question --> Intent
Intent --> Permissions
Permissions --> API
API --> VerifiedResult
VerifiedResult --> TimestampedAnswer
```

## PART 22 — Additional intelligent features

Missed bus হলে বিকল্প ETA, deadline risk ও অনুমতিতে নতুন alarm। SOS-এ role, bus, trip, location, category, timestamp এবং sent/received আলাদা। Breakdown-এ admin, passenger ও reassignment, পূর্বের ইতিহাস অক্ষত।

রুট, সময়, অতিরিক্ত বাস, underuse ও পরদিনের demand। last service, interval, history, reminder, problem log ও পর্যাপ্ত data-তে predictive maintenance। offline-এ route, schedule, last location, pending boarding, notification schedule, recovery, sync ও deduplication।


## PART 23 — Main research direction

A Reliability-Aware and Deadline-Sensitive Adaptive Alerting Framework for Reducing Missed Buses and Passenger Waiting Time under Uncertain Mobility Conditions

RAPAB — Reliability-Aware Adaptive Passenger Alert and Boarding Framework। Working name, যাচাই বাকি।

Can personalized and reliability-aware adaptive alerts reduce missed-bus incidents without creating excessive passenger waiting time when GPS and transportation conditions are uncertain?

Fixed alarm-এর তুলনায় miss কমে কি না, প্রস্তুতির সময় ধরে অপেক্ষা কমে কি না, দুর্বল GPS-এ ভুল alert কমে কি না, deadline-এ on-time arrival বাড়ে কি না, feedback ও কম খরচের ফোনভিত্তিক ব্যবস্থা কার্যকর কি না পরীক্ষা করুন। ফল আগে ঠিক নয়।


## PART 24 — Proposed research contributions

১ • GPS data age, accuracy, missing updates, network latency, গতির সামঞ্জস্য, পূর্বের prediction error ও route consistency দিয়ে মান যাচাই। ভালো হলে স্বাভাবিক অনুমান, আংশিক ডেটায় বিস্তৃত সময়সীমা, দুর্বল সিগন্যালে সতর্ক সিদ্ধান্ত, অবিশ্বস্ত হলে prediction বন্ধ, offline হলে সতর্কতাসহ cached schedule।

২ • ব্যক্তিগত সময়। A-এর প্রস্তুতি ৩, হাঁটা ৫, সুরক্ষা ২ মিনিট হলে ১০ মিনিট আগে অ্যালার্ম। B-এর ৮, ৭ ও ৩ হলে ১৮ মিনিট আগে। সম্মতি নিয়ে আচরণ থেকে শিখুন।

৩ • বাস ধরা ও সময়মতো গন্তব্যে পৌঁছানোর যৌথ ঝুঁকি। প্রথমটি সহজ হলেও দ্বিতীয়টি ব্যর্থ হতে পারে।

৪ • অ্যালার্ম নির্ধারিত, পাঠানো, ফোনে পৌঁছানো, দেখা, ওঠা, মিসের কারণ, ইচ্ছাকৃত বাতিল ও সময়ের ত্রুটি আলাদা রাখুন। অজানা ফলাফলকে ব্যর্থতা বলবেন না। যাচাই করা ফল পরবর্তী প্রশিক্ষণে ব্যবহার করুন।

৫ • পরিবর্তনশীল GPS sampling, কম ব্যান্ডউইডথ, ফোননির্ভর boarding, একই রুটের shared prediction ও সাশ্রয়ী server। নির্ভুলতার বিনিময়ে কী সাশ্রয় হলো মাপুন।

Quality score, prediction eligibility, interval ও fallback-এর সঙ্গে prediction দিতে অস্বীকৃতির ফলও মাপুন। ব্যক্তিগত মডেল সম্ভব হলে ফোনে। Actual arrival, boarding, destination time, scheduled ও delivered alarm, response, miss ও cancel reason সংরক্ষণ। Validation ও approval ছাড়া production update নয়।


```mermaid
flowchart TD
GPS --> Prediction
Prediction --> Risk
Risk --> Alarm
Alarm --> Response
Response --> Boarding
Boarding --> Evaluation
Evaluation --> ApprovedUpdate
ApprovedUpdate --> Prediction
```

## PART 25 — Mathematical research framework

সব সময় একই ঘড়ি ও এককে প্রকাশ করুন। প্রস্তুতি, হাঁটা ও যাত্রার সময় duration। অন্যগুলো timestamp। যাত্রীর ওঠার শেষ সময় ও বাস স্টপে প্রথম পৌঁছানোর সময় আলাদা রাখুন।

|চিহ্ন|সংজ্ঞা|
|---|---|
|Ta, Tp, Tw|অ্যালার্মের সময়, প্রস্তুতির সময়কাল, হাঁটার সময়কাল|
|Tb, Td, Tr|ওঠার শেষ সময়, গন্তব্যের deadline, এরপরের যাত্রার সময়কাল|
|R|তথ্যের নির্ভরযোগ্যতা|

### নির্বাচিত বাসের ঝুঁকি

Pmiss = P(Ta + Tp + Tw > Tb)

Plate = P(Tb + Tr > Td   ·   boarded)

Pfailure = Pmiss + (1 − Pmiss) × Plate

এই হিসাব নির্বাচিত বাস ধরতে না পারাকে ব্যর্থতা ধরে। পরবর্তী বাস নিয়ে সময়মতো পৌঁছালে সেটি আলাদা journey outcome। স্বেচ্ছা বাতিল বিশ্লেষণে আলাদা রাখুন।

### প্রস্তাবিত সিদ্ধান্ত

Minimize J = α × Pfailure + β × W + γ × E + δ × F

W স্বাভাবিকীকৃত অপেক্ষা, E স্বাভাবিকীকৃত শক্তি ব্যয়, F ভুল সতর্কতার হার। α, β, γ, δ উদ্দেশ্যের ওজন। R অনুযায়ী সময়ের বণ্টন ও fallback নির্ধারণের নিয়ম লিখুন। ট্রিপ ও সতর্কতার সময়ের বিকল্পগুলোর মধ্যে অনুমোদিত সিদ্ধান্ত বাছুন।

মডেলের বণ্টন, ওজন, সীমা ও calibration training/validation data দিয়ে স্থির করুন। test ফল দেখে ওজন বদলাবেন না। এটি প্রাথমিক formulation, প্রমাণিত নতুন algorithm নয়।

Wn ও En স্বাভাবিকীকৃত অপেক্ষা ও শক্তি। R অনুযায়ী অনিশ্চয়তা পরিবর্তন, missing values ও units নথিভুক্ত। অন্য বাস ধরে সফল হলে সেটি আলাদা outcome।


## PART 26 — AI and machine learning pipeline

Reliability-Aware Adaptive Passenger Alert and Boarding Framework। লাইভ GPS-এর মান যাচাই করে ট্রাফিক ও পূর্বের যাত্রার তথ্য মিলিয়ে সম্ভাব্য আগমনকালের বণ্টন তৈরি করুন। হাঁটার সময়, প্রস্তুতির আচরণ ও পরীক্ষার সময়সীমা দিয়ে ঝুঁকি মূল্যায়ন করুন। এরপর সতর্কতার সময় নির্বাচন, ফোনে ডেলিভারি, বোর্ডিং যাচাই, প্রকৃত ফল ও মূল্যায়ন।

|মডিউল|প্রস্তাবিত পদ্ধতি|পর্যায়|
|---|---|---|
|Arrival Prediction|XGBoost|মূল|
|Arrival Uncertainty|Quantile regression|মূল|
|Reliability|পরিসংখ্যান ও ML|মূল|
|Personalized Alarm|Adaptive decision model|মূল|
|Deadline Risk|Probabilistic model|মূল|
|Boarding Detection|Random Forest, sensor fusion|মূল|
|Traffic Prediction|Gradient boosting|পরবর্তী|
|Passenger Demand|Time-series model|পরবর্তী|
|Anomaly Detection|Isolation Forest|পরবর্তী|
|AI Assistant|Local language model|পরবর্তী|

### শুরুর ডেটা ও মডেল নির্বাচন

প্রথম দিন থেকেই Python-এ training, evaluation ও inference আলাদা করুন। ডেটা কম হলে Schedule বা সাধারণ গতি-ভিত্তিক অনুমান স্পষ্টভাবে চিহ্নিত করুন। পরীক্ষামূলক ডেটা দিয়ে pipeline চালানো গেলেও বাস্তব accuracy দাবি নয়। তুলনায় জয়ী ও অনুমোদিত মডেল deploy করুন। পুরোনো মডেলে ফেরার ব্যবস্থা রাখুন।

বিকল্প LightGBM, Random Forest, conformal calibration, statistical forecasting, intent classification ও lightweight personalization। Cold start → historical features → personal feedback → drift check → retraining → comparison → approval → deployment → rollback।

প্রতি মডেলের নাম, version, training date, dataset version, features, hyperparameters, seed, metrics, validation, limitations, artifact hash ও approval status সংরক্ষণ।


## PART 27 — Research dataset design

Bangladesh University Bus Mobility Dataset • BUBMD। নাম ও সংগ্রহের পরিমাণ প্রস্তাবিত।

### Data dictionary

|বিভাগ|সংরক্ষিত তথ্য|
|---|---|
|GPS ও যান|Latitude, longitude, timestamp, speed, direction, bus ID|
|রুট ও পরিবেশ|Route ID, stop ID, distance, দিন, সময়, পাওয়া ট্রাফিক তথ্য|
|নির্ভরযোগ্যতা|GPS accuracy, missing updates, network delay|
|যাত্রী|Pseudonymous ID, হাঁটা ও প্রস্তুতির সময়|
|Alarm|নির্ধারিত, পাঠানো ও ডেলিভারির সময়, সাড়া|
|Prediction|ETA, lower ও upper bound, model version, error|
|Boarding ও ফল|নিশ্চিত ওঠা ও নামা, সফল, মিস, বাতিল বা অজানা|
|Performance|Battery, network usage, latency|

### প্রাথমিক সংগ্রহ পরিকল্পনা

১–৩ বিশ্ববিদ্যালয়, ৫–১০ বাস, অন্তত ৫ রুট, ২০০–৫০০ সম্মত অংশগ্রহণকারী, ৩–৬ মাস, ১০,০০০ বা বেশি journey record লক্ষ্য। Peak, off-peak ও দুর্বল নেটওয়ার্ক অন্তর্ভুক্ত। অনুমতি, pilot ফল ও statistical power অনুযায়ী চূড়ান্ত sample।

### নৈতিকতা

প্রয়োজনীয় বিশ্ববিদ্যালয় ethics approval ও informed consent নিয়ে স্বেচ্ছায় অংশগ্রহণ, প্রত্যাহার, pseudonymization, ন্যূনতম তথ্য, নিরাপদ storage, সীমিত retention ও নিয়ন্ত্রিত access। পরিচয়ছদ্মকরণেও GPS থেকে পরিচয় অনুমান সম্ভব। ব্যক্তিগত GPS history প্রকাশ নয়। নিরাপদ aggregate বা synthetic sample দিন।

Vehicle capacity, assigned direction, segment, stop duration, route progress, preparation, alarm preference, signal age, missing counts, predicted risk ও GPS interval অন্তর্ভুক্ত। Raw, cleaned, processed ও train data আলাদা। version, missing/duplicate audit, leakage check ও reproducibility বাধ্যতামূলক।


## PART 28 — Research experimental design

### তুলনার ভিত্তি

B1 fixed schedule, B2 fixed distance, B3 speed-based ETA, B4 ETA + walking, B5 optimized safety buffer, B6 ML ETA + reminder। একই test trips ও একই সময়ে উপলব্ধ তথ্য দিয়ে RAPAB-এর তুলনা। সাম্প্রতিক শক্তিশালী baseline যোগ করুন।

### সূচক

|ক্ষেত্র|পরিমাপ|
|---|---|
|সময়|MAE গড় পরম ত্রুটি, RMSE বড় ত্রুটির প্রভাব, ETA interval coverage ও width|
|যাত্রা|Missed bus rate, mean waiting time, deadline violation rate|
|Alarm|False alarm rate, delivery latency, delivery success|
|Probability|Brier score ও calibration|
|Boarding|Precision, recall, F1, duplicate count|
|সিস্টেম|Battery, network usage, API latency, cost per journey|
|ব্যবহারযোগ্যতা|SUS score ও ব্যবহারকারীর মতামত|

### কোন অংশ কাজ করছে?

একবারে একটি করে reliability, personalization, deadline awareness, boarding feedback, adaptive alarm, adaptive sampling সরিয়ে পূর্ণ framework-এর সঙ্গে তুলনা করুন।

সময় অনুযায়ী train, validation ও test ভাগ। অদেখা রুট ও যাত্রী পরীক্ষা। Confidence interval, effect size, উপযুক্ত significance test, sensitivity, missing data, computational cost ও multiple comparisons বিশ্লেষণ। একই ব্যক্তি ও ট্রিপে পুনরাবৃত্তি বিবেচনায় clustered analysis করুন।

সিমুলেশনে বাস্তব আচরণের পরিবর্তন প্রমাণ হয় না। সম্মত pilot-এ আলাদা verified boarding log দিয়ে ground truth নিন। পরীক্ষার দিনে যাচাইহীন অ্যালার্মের ওপর নির্ভর করাবেন না।

Cross-institution evaluation সম্ভব হলে করুন। historical replay → simulation → shadow mode → controlled device tests → consenting pilot → noncritical journeys → approved deployment। পরীক্ষার দিন AI-এর ওপর একমাত্র নির্ভরতা নয়।


## PART 29 — Research hypotheses

RQ1. Can reliability-aware adaptive alerts reduce missed-bus incidents and passenger waiting time compared with conventional reminder systems?

RQ2. Can personalized walking-time and preparation-time estimation improve boarding success?

RQ3. Does joint optimization of boarding probability and destination deadlines improve time-critical journeys?

RQ4. How robust is the proposed framework under intermittent connectivity and GPS uncertainty?

RQ5. Can adaptive GPS sampling reduce energy consumption without significantly degrading prediction accuracy?

|ID|পরীক্ষায় যা যাচাই করা হবে|
|---|---|
|H1|Adaptive alarm বাস মিসের হার কমায়।|
|H2|Personalized alert অপ্রয়োজনীয় অপেক্ষা কমায়।|
|H3|Reliability assessment দুর্বল GPS-এ অনুমান উন্নত করে।|
|H4|Deadline-based planning দেরি কমায়।|
|H5|Adaptive sampling ব্যাটারির ব্যবহার কমায়।|

প্রতিটির বিপরীতে null hypothesis, effect size, গ্রহণযোগ্য নির্ভুলতা হ্রাসের সীমা এবং statistical test আগেই নির্ধারণ করুন। প্রথম পেপারে প্রধান ফল হিসেবে missed-bus rate এবং waiting time রাখার প্রস্তাব। আগে অ্যালার্ম দিয়ে অপেক্ষা অস্বাভাবিক বাড়লে তা সাফল্য বলে দেখাবেন না।

H6 • একাধিক সেন্সর ব্যবহার করলে দ্বৈত গণনা কমতে পারে। প্রত্যেকটির null hypothesis দিন। বিপরীত ফলও প্রকাশ করুন।


## PART 30 — Research novelty verification

Arrival uncertainty, যাত্রীর সিদ্ধান্ত, অপেক্ষার সময়, সময়সীমাভিত্তিক রুট, বাড়তি সময় হাতে রাখা এবং হাঁটার সময়সহ departure reminder আগেই অনুসন্ধান করা হয়েছে। পরিশিষ্ট D-তে প্রাথমিক উৎস আছে। শুধু GPS, AI বা alarm যোগ করলে নতুনত্ব প্রমাণিত হয় না।

প্রাসঙ্গিকতা অনুযায়ী প্রাথমিকভাবে ৩০–৫০টি সরাসরি প্রাসঙ্গিক গবেষণাপত্র যাচাইয়ের লক্ষ্য। সংখ্যা পূরণ করতে অপ্রাসঙ্গিক প্রবন্ধ নয়। Search date, database, query, সময়সীমা, inclusion/exclusion, duplicate removal, screening ও বাদ দেওয়ার কারণ রাখুন।

AI-based bus arrival prediction, intelligent transport, personalized transit notification, uncertainty-aware mobility, GPS reliability, adaptive alarms, passenger boarding, smartphone sensor fusion, deadline-aware transportation ও low-cost transport intelligence খুঁজুন।

|Matrix|প্রতিটি পেপারের জন্য তথ্য|
|---|---|
|পরিচয়|Paper ID, মূল title, verified authors, year, journal, DOI বা স্থায়ী লিংক|
|গুণমান|Quartile-এর উৎস, category ও বছর, প্রাথমিক paper নাকি product|
|পদ্ধতি|Dataset, algorithm, metrics, split, baseline|
|প্রমাণ|প্রকৃত ফলাফল, কোন page/table-এ, limitation|
|অবদান|Research gap, আমাদের সঙ্গে মিল ও প্রস্তাবিত উন্নতি|

S02-এ নিকটতম পদ্ধতির সঙ্গে তুলনা করে কোন gap সত্যিই খোলা তা লিখুন। প্রমাণ অস্পষ্ট হলে প্রশ্ন পরিবর্তন করুন। Full text পাওয়া না গেলে কী যাচাই হয়নি লিখুন।

Probabilistic ETA, sensor fusion, personalized departure, waiting-time optimization ও energy-efficient GPS অন্তর্ভুক্ত। DOI বানানো, abstract-কে full review বলা, যাচাইবিহীন quartile বা বিশ্বপ্রথম দাবি নিষিদ্ধ।


## PART 31 — Software technology stack

Flutter ও Dart বাদ। পুরোনো প্রকল্প শুধু reference। Android প্রথমে, iOS পরে। একই app-এ তিন role, বড় পর্দার জন্য অতিরিক্ত web admin।

|স্তর|প্রস্তাবিত প্রযুক্তি|
|---|---|
|Mobile ও Android|React Native, TypeScript, Kotlin native modules|
|Web admin|React.js, TypeScript, Apache ECharts|
|Backend|Python FastAPI, WebSocket|
|Database|PostgreSQL, PostGIS|
|Maps ও routing|MapLibre, OpenStreetMap, OSRM|
|ML ও ডেটা|Scikit-learn, XGBoost, Pandas, NumPy|
|Research|Jupyter Notebook|
|Testing|Pytest, Jest ও Android device tests|
|Deployment|Docker, GitHub, GitHub Actions|

Compatibility, license ও security যাচাই করে stable dependency এবং lockfile রাখুন।


## PART 32 — Database architecture

|টেবিল|কাজ|
|---|---|
|users, roles, institutions|অ্যাকাউন্ট, অনুমতি, বিশ্ববিদ্যালয়|
|students, drivers, vehicles|প্রোফাইল ও বাস|
|routes, stops, route_stops|রুট, স্টপ, যাওয়ার দিক ও স্টপের ক্রম|
|schedules, trips, trip_interests|সময়সূচি, ট্রিপ ও অপেক্ষমাণ যাত্রী|
|gps_logs, traffic_observations|অবস্থানের রেকর্ড ও ট্রাফিক|
|predictions|ETA, সীমা ও পূর্বানুমানের সময়|
|alarm_preferences, alarm_events, alarm_responses|পছন্দ, অ্যালার্মের ইতিহাস ও সাড়া|
|boarding_events, passenger_journeys|ওঠা, নামা ও পূর্ণ যাত্রা|
|fare_policies, payments|ভাড়ার নিয়ম ও লেনদেন|
|incidents, complaints|জরুরি ঘটনা ও অভিযোগ|
|model_versions, experiment_runs|মডেলের ইতিহাস ও পরীক্ষা|
|research_consents, audit_logs|গবেষণার সম্মতি ও প্রশাসনিক কাজ|

ডেটা অখণ্ডতা

সব টেবিলে উপযুক্ত constraint, foreign key, index, validation ও access control। একই প্রতিষ্ঠানের সীমা যাচাই করুন। আলাদা trip ID ও student ID-তে একটি সক্রিয় journey। প্রতিটি event-এর নিজস্ব ID, event time ও server receipt time থাকবে। অফলাইনের পুরোনো পয়েন্ট নতুন live অবস্থানকে প্রতিস্থাপন করবে না। পূর্বানুমান আলাদাভাবে সংরক্ষণ করে পরে প্রকৃত ফলের সঙ্গে মিলান।

আরও টেবিল • permissions, vehicle_assignments, current_vehicle_locations, payment_adjustments, maintenance_logs, notifications, sessions। timestamps UTC, প্রদর্শন Asia/Dhaka। migrations, indexes, unique constraint, backup, restore, retention ও audit রাখুন।

এক প্রতিষ্ঠান বহু user। user student বা driver profile-এর সঙ্গে যুক্ত। routes ও stops যুক্ত route_stops দিয়ে। vehicle, driver ও route থেকে বহু trip। প্রতি trip-এ বহু GPS log, prediction ও student journey। প্রতিটি journey-তে একাধিক boarding event, alarm ও payment।


```mermaid
flowchart TD
Institutions --> Users
Users --> Students
Users --> Drivers
Routes --> RouteStops
Routes --> Trips
Stops --> RouteStops
Vehicles --> Trips
Drivers --> Trips
Students --> Journeys
Trips --> GPSLogs
Trips --> Predictions
Trips --> Journeys
Journeys --> Boardings
Journeys --> Alarms
Journeys --> Payments
```

## PART 33 — Backend API design

প্রস্তাবিত REST ও WebSocket contract। সব path-এর আগে /api/v1। OpenAPI, input validation, প্রযোজ্য auth, record authorization, errors ও audit রাখুন।

|Method|Path|Purpose|
|---|---|---|
|POST|/auth/register, /auth/login, /auth/logout, /auth/refresh|অ্যাকাউন্ট ও session|
|GET, DELETE|/users/me|নিজের profile, deletion request|
|GET|/routes, /stops, /schedules|রুট, স্টপ, সময়সূচি|
|GET|/journeys/options|বাস প্রস্তাব|
|POST|/interests|বাস নির্বাচন|
|POST|/trips/{id}/start, /trips/{id}/positions, /trips/{id}/end|ট্রিপ ও GPS|
|GET|/trips/{id}/occupancy, /trips/{id}/eta|যাত্রী ও ETA|
|POST|/journeys/risk, /alarms, /journeys/{id}/events|ঝুঁকি, alarm, boarding|
|GET|/journeys/{id}/fare|ভাড়া|
|POST|/payments/claim, /payments/{id}/verify|দাবি ও যাচাই|
|POST|/assistant/query|সহায়তা|
|GET|/admin/analytics|ড্যাশবোর্ড|

## PART 34 — Professional UI/UX design system

|রং|Hex|ব্যবহার|
|---|---|---|
|Deep Navy|#0F172A|Navigation|
|Royal Blue|#2563EB|Primary action|
|Emerald Green|#10B981|Success|
|Amber|#F59E0B|Warning|
|Red|#EF4444|Emergency|
|Light Grey|#F8FAFC|Background|
|White|#FFFFFF|Cards|

বাংলা ও English, dark ও light mode, বড় map ও touch target, পাঠযোগ্য font, responsive screen, পরিষ্কার bus number, live status, সহজ navigation। Loading, empty, error ও offline অবস্থার আলাদা বার্তা। Screen reader labels, high contrast, রঙের সঙ্গে icon ও text।

Slate #475569 secondary text। পরিচ্ছন্ন, সহজ, মানচিত্রকেন্দ্রিক responsive layout। adjustable font, reduced motion ও colour-blind-friendly indicators। উপরে logo, greeting, notifications ও avatar। মাঝে search, map, marker, number, ETA ও update। নিচে pickup, destination, interval, AI reason, alarm, seats ও primary button।

No Journey → Find My Bus। Search Complete → Select Bus। Waiting → Track My Bus। Arrived → Verify Boarding। Onboard → View Destination। Completed → View Receipt।


## PART 35 — Cybersecurity and privacy

Secure login, Argon2id password hashing, role ও record-ভিত্তিক authorization, Admin MFA, HTTPS/TLS, স্বল্পমেয়াদি access token, session revoke, সংবেদনশীল ডেটা encryption, server-side secrets, backend validation, rate limiting, least-privilege database, audit logs, encrypted backup ও restore test।

GitHub বা APK-তে secret নয়। পুরোনো Firebase credential পুনর্ব্যবহার নয়। অন্য শিক্ষার্থীর অবস্থান দেখা যাবে না। চালকের ব্যক্তিগত তথ্য সীমিত রাখুন। নিয়ন্ত্রিত role change, trip শেষে অপ্রয়োজনীয় tracking বন্ধ, গবেষণার জন্য আলাদা পরিচয়মুক্ত export, sensitive admin action নথিভুক্ত ও নিয়মিত restore test।

Session expiry, protected logs, consent withdrawal, deletion ও data request দিন। invalid coordinates, timestamp, sequence, duplicates, unreasonable speed, route mismatch ও missing GPS পরীক্ষা। সন্দেহজনক হলে review, GPS error একা অপরাধের প্রমাণ নয়।


## PART 36 — Google Play and future release

এখন Store submission নয়। প্রথম build থেকে প্রযোজ্য নীতি মেনে প্রস্তুতি। Release-এর আগে বর্তমান নিয়ম যাচাই ও evidence সংরক্ষণ আবশ্যক। আগাম approval নিশ্চিত নয়।

### Release checklist

|বিষয়|যাচাই|
|---|---|
|পরিচয় ও build|Unique app ID, version, signed release APK, Android App Bundle, প্রযোজ্য target SDK ও supported devices|
|ব্যক্তিগত তথ্য|Privacy policy URL, terms, consent, retention, third-party SDK, Data Safety ও account deletion|
|Location|ব্যবহার স্পষ্ট করে বলা, প্রয়োজনীয় সর্বনিম্ন permission, foreground service declaration, প্রয়োজনে background declaration ও demo video|
|অন্যান্য অনুমতি|User-controlled notification, যোগ্যতা অনুযায়ী exact alarm, প্রয়োজনমতো Bluetooth, QR-এর সময় camera|
|Review|AI reporting প্রযোজ্য হলে, content rating, reviewer login, accessibility ও crash tests, account-specific testing|

### ফোনে সতর্কতা

Alarm readiness test, permission status, battery optimization guidance, sound ও vibration controls, service status, last successful alert। সব permission শুরুতেই চাইবেন না। চালক দৃশ্যমান অ্যাপ থেকে Start Trip করবেন। প্রয়োজনমতো visible service notification দিন। Full-screen ও restricted exact alarm অনুমোদিত ধরে নেবেন না।

Notification বন্ধ বা force-stop অবস্থায় অ্যালার্মের নিশ্চয়তা নেই। অনুমতি অতিক্রম নয়। প্রয়োজনে অ্যাপ ও বাইরের ওয়েবপেজ থেকে account deletion request। জরুরি অনুমতি না থাকলে বিকল্প দেখান। পরিশিষ্ট D-তে নথি।

Version code, signed key security, SSO review, background service requirements, testing যোগ্যতা ও latest policy আবার যাচাই। Journey-তে location, accurate tracking-এ precise location, BLE-তে Bluetooth, QR-এ camera, alert-এ vibration, sync-এ internet প্রয়োজন। contextual permission, explanation ও denial fallback দিন।


## PART 37 — Zero additional cost strategy

লক্ষ্য পিসি • Intel Core i3 8th Gen, Windows 10, 8 GB RAM, dedicated GPU নেই। শুধু browser, GitHub ও বাস্তব Android ফোন যথেষ্ট রাখার পরিকল্পনা। স্থানীয় Android Studio, emulator, Docker stack বা বড় LLM বাধ্যতামূলক নয়।

React Native, React, Python, FastAPI, PostgreSQL, PostGIS, Scikit-learn, XGBoost, MapLibre, OSM data, OSRM software ও APK testing-এ আলাদা লাইসেন্স খরচ শূন্য রাখার লক্ষ্য। GPS ও Bluetooth-এর জন্য বর্তমান ফোন। AI training ও development server-এ বিদ্যমান কম্পিউটার অথবা অনুমোদিত বিশ্ববিদ্যালয়ের অবকাঠামো।

Paid AI API, Google routing, SMS OTP, commercial DB, dedicated GPS hardware, paid map, বাধ্যতামূলক cloud subscription ও paid analytics এড়ান। OSM attribution রাখুন। public tiles-এর ব্যবহার সীমিত। Server, tiles, data, বিদ্যুৎ, storage, backup ও maintenance হিসাব করুন। প্রকৃত খরচ না মেপে zero operational cost দাবি নয়।

বিদ্যমান সীমার মধ্যে APK, নিজস্ব inference ও বিনা subscription। paid trial auto-charge নয়। quota শেষ বা billing অনিশ্চিত হলে scope কমান। স্থায়ী HTTPS/WSS backend, DB, storage ও backup-এর জন্য অনুমোদিত existing server প্রয়োজন। না পেলে local demo বা নির্দিষ্ট pilot।


## PART 38 — GitHub-based automated development

Voice Studio-এর 4ccb829 snapshot-এ .github/workflows/android-build.yml দেখেছি। main push ও workflow_dispatch, Ubuntu runner, release/debug APK ও upload-artifact আছে। নতুন repo-তে এর ধরন নিন, পুরোনো key বা workflow হুবহু কপি নয়।

Claude → অনুমোদিত GitHub → feature branch → review → অনুমোদিত Actions → APK → ফোন → issue ও feedback → correction ও retest। access, spec, install ও feedback ব্যবহারকারীর অংশ। প্রতিবার source download নয়।

শুধু manual workflow_dispatch দিয়ে শুরু। standard runner, timeout, cache, lockfile, TypeScript validation, Pytest ও integration tests, Android build, signing check, checksum, log, short retention, failure report ও concurrency control। billing ও quota যাচাইয়ের আগে auto build নয়।

৩. প্রথমে Metro ছাড়া ফোনে চালানো যায় এমন standalone QA build। একই package ও স্থায়ী আলাদা QA key দিয়ে update test করুন। অস্থায়ী key বদলালে update নাও হতে পারে। release key শুধু protected environment-এ। signed AAB Store-এর জন্য, ফোনে পরীক্ষা APK দিয়ে।

ফোনে

GitHub → Actions → Android build → সফল run → Artifacts → ZIP খুলে APK। বিশ্বস্ত build ID ও checksum মিলিয়ে ইনস্টল। feedback-এ build, phone model, Android version, steps, expected, actual ও পরিচয়মুক্ত screenshot দিন।

Package ID, স্থায়ী QA signing key, version ও environment label বজায় রাখুন। Metro ছাড়াই চালু হবে।


```mermaid
flowchart TD
Claude --> Repository
Repository --> Branch
Branch --> Tests
Tests --> Actions
Actions --> APK
APK --> Phone
Phone --> Feedback
Feedback --> Branch
```

## PART 39 — Professional repository structure

প্রস্তাবিত নতুন repository • AI-Driven-Bus-Tracking-and-Location-Alarm-System। পুরোনো Flutter repository অপরিবর্তিত। এক repository-তে নিচের কাঠামো।

|ডিরেক্টরি|উদ্দেশ্য|
|---|---|
|apps/mobile/ ও apps/admin/|React Native ও React dashboard|
|services/api/ ও services/ai/|Python backend ও AI engine|
|packages/shared/ ও database/|Shared contracts, schema ও migration|
|research/ ও notebooks/|Protocol, পরীক্ষা ও গবেষণা|
|datasets/ ও models/|Data docs ও model metadata, গোপন কাঁচা ডেটা নয়|
|tests/ ও docs/|Automated tests ও documentation|
|security/ ও compliance/|Security এবং Play checklist|
|deployment/ ও .github/workflows/|Deployment ও GitHub Actions|

### প্রয়োজনীয় নথি

README.md, Software Requirements Specification, System Architecture, Database ER Diagram, Data Flow Diagram, Use Case Diagram, Sequence Diagram, API Documentation, Installation Guide, Developer Guide, User Manual, Research Protocol, Dataset Datasheet, AI Model Card, Experiment Log, Security Policy, Privacy Policy, Testing Report, Deployment Guide, Research Paper ও Reproducibility Guide।

ফাইলগুলো প্রয়োজনীয় পর্যায়ে তৈরি করুন। README থেকে সর্বশেষ স্থিতি, build run, phone test, research evidence ও known issues-এ সরাসরি লিংক দিন। ফাঁকা ফোল্ডার বা stub-কে সম্পন্ন feature হিসেবে গণনা নয়।

CLAUDE.md স্থায়ী নির্দেশনা। CHANGELOG.md সংস্করণ, docs/STATUS.md অগ্রগতি, docs/DECISIONS.md সিদ্ধান্ত, docs/TESTING.md পরীক্ষা, docs/KNOWN_ISSUES.md সমস্যা। research/literature.csv-তে পেপার matrix।


## PART 40 — Software testing and quality assurance

Unit, integration, API, database, Android device, end-to-end, background, alarm delivery, GPS accuracy, Bluetooth detection, security, performance, load, battery, offline recovery, user acceptance ও AI evaluation।

Authentication, record permissions, AI, data integrity ও user acceptance অন্তর্ভুক্ত।

TC-01 • আগে আসা → alarm update

TC-02 • দেরি → ETA adjustment

TC-03 • চায়ের দোকান → ভুল boarding নয়

TC-04 • locked phone → অনুমোদিত delivery

TC-05 • notification off → warning

TC-06 • internet off → offline

TC-07 • driver GPS off → warning

TC-08 • পাশাপাশি বাস → ID যাচাই

TC-09 • ভুল বাস → সতর্কতা

TC-10 • সাময়িক exit → পুনর্গণনা নয়

TC-11 • miss → alternative

TC-12 • breakdown → emergency update

TC-13 • invalid GPS → reject বা review

TC-14 • ঘুমন্ত যাত্রী → destination alert

TC-15 • পাশের রাস্তা → ভুল alarm নয়

TC-16 • duplicate payment → একবার

TC-17 • server down → recovery

TC-18 • AI unavailable → fallback

TC-19 • cancel → alarm বন্ধ

TC-20 • concurrent users → performance report

TC-21 • restart → active journey recovery

TC-22 • battery saver → warning

TC-23 • repeated QR → single boarding

TC-24 • wrong role → denied

TC-25 • old packet → latest preserved

TC-26 • GPS recovery → resume

TC-27 • bus change → waiting corrected

TC-28 • fare update → old records preserved

TC-29 • consent withdrawn → future research collection stopped

TC-30 • invalid AI result → suppressed

Log test ID, preconditions, device, app version, steps, expected, actual, evidence, pass/fail, issue reference ও retest।


## PART 41 — Development roadmap

|Stage|কাজ|প্রমাণ|
|---|---|---|
|S00|Project finalization|Master blueprint|
|S01|Literature review|Verified paper matrix|
|S02|Research gap|Novelty assessment|
|S03|Research methodology|Algorithm ও protocol|
|S04|Software requirements|SRS|
|S05|UI/UX|Wireframe ও prototype|
|S06|Architecture ও database|ERD, DFD, API design|
|S07|Initial development|Authentication ও তিনটি role|
|S08|Live tracking|ফোনে GPS test|
|S09|Smart alarm|Alarm engine ও delivery log|
|S10|Passenger ও fare|Boarding ও payment test|
|S11|AI development|Trained ও evaluated model|
|S12|Admin ও analytics|Dashboard ও report|
|S13|Security ও field test|Validation report|
|S14|Publication preparation|Manuscript ও evidence|

প্রতিটি ধাপের রেকর্ড

Objective, Input, Implementation, Output, Verification, Identified Issues, Correction, Final Status, Evidence, Next Stage Dependency। PASS মানে নির্ধারিত পরীক্ষা সফল, PARTIAL মানে আংশিক, FAIL মানে যাচাই ব্যর্থ, PENDING মানে এখনো শুরু বা যাচাই হয়নি। প্রমাণ ছাড়া PASS নয়।

S01 চলাকালেই APK scaffold ও build pipeline শুরু করা যায়। Final algorithm ঘোষণার আগে gap যাচাই।


## PART 42 — Development priority

|Version|কাজ|
|---|---|
|0.1|Repo, structure, React Native, Kotlin, FastAPI, দ্বিভাষিক navigation, তিন dashboard preview, Actions ও standalone demo APK|
|0.5|Auth, তিন dashboard, bus, route, schedule, GPS, নির্বাচন, waiting, basic alarm, QR, fare ও research log|
|1.0|ETA model, reliability, personalized alarm, deadline, destination, boarding, reconciliation, fare policy, dataset, evaluation dashboard, offline ও security|
|2.0|Sensor boarding, behavior, demand, traffic, assistant, routing, analytics ও energy|
|3.0|Device validation, performance, security, documentation, Play review, backup, signing ও deployment readiness|

## PART 43 — Proposed project timeline

Day 1–5 repo, CI ও demo APK। Week 1–2 UI, login ও architecture। Week 3–4 roles, route, GPS ও map। Week 5–6 alarm ও tracking। Week 7–8 QR, fare ও admin। Week 9–12 pilot readiness। Month 3–6 data collection ও AI। এরপর ১–২ মাস evaluation ও manuscript। নিয়মিত development, প্রয়োজনীয় access ও phone testing ধরে অনুমান। journal review আলাদা।


## PART 44 — Journal publication strategy

A Reliability-Aware and Deadline-Sensitive Adaptive Alerting Framework for Reducing Missed Buses and Passenger Waiting Time under Uncertain Mobility Conditions

প্রথম paper-এর মূল ফল নির্ভরযোগ্য ETA, adaptive alarm, ব্যক্তিগত প্রস্তুতি, deadline risk, missed bus ও অপেক্ষা কমানো এবং দুর্বল সংযোগে কার্যকারিতা।

দ্বিতীয় সম্ভাবনা • A Smartphone-Based Multisensor Framework for Automatic Passenger Boarding Detection and Duplicate Counting Prevention। GPS, Bluetooth, motion, classification, temporary exit ও reboarding।

তৃতীয় সম্ভাবনা • Low-Cost Spatiotemporal Traffic Prediction Using Sparse Fleet GPS Data in Resource-Constrained Transportation Networks। প্রত্যেকটিতে স্বতন্ত্র প্রশ্ন ও প্রমাণ আবশ্যক।

IEEE Transactions on Intelligent Transportation Systems • Transportation Research Part C: Emerging Technologies • Journal of Intelligent Transportation Systems • Expert Systems with Applications • IET Intelligent Transport Systems • Public Transport।

এগুলো বিষয়ভিত্তিক প্রার্থী। জমা দেওয়ার সময় সংশ্লিষ্ট বছর ও category-সহ JCR অথবা SJR quartile আলাদাভাবে যাচাই করুন। Scope, author instructions, publication fee, অতিরিক্ত page charge এবং প্রযোজ্য subscription বা no-mandatory-APC পথ দেখুন। কোনো journal-এর quartile বা গ্রহণযোগ্যতা এখানে নিশ্চিত করা হয়নি।

Manuscript • Abstract → Introduction → Problem Statement → Related Work → Research Gap → Research Questions → Mathematical Formulation → Proposed Methodology → Architecture → Dataset → Experimental Setup → Results → Baselines → Ablation → Statistical Analysis → Computational Cost → Discussion → Ethics → Limitations → Conclusion → Future Work → References → Supplementary Materials।


## PART 45 — Strict development and research rules

R-01 • Flutter ও Dart নয়

R-02 • React Native, TypeScript, Kotlin, Python

R-03 • একটি mobile app

R-04 • তিন role আলাদা

R-05 • demo থেকে production auth পৃথক

R-06 • fake live data নিষিদ্ধ

R-07 • hardcoded movement বাস্তব নয়

R-08 • গুরুত্বপূর্ণ module-এ automated test

R-09 • অকার্যকর আলংকারিক button নয়

R-10 • অসম্পূর্ণ feature Pending

R-11 • AI মূল গবেষণা

R-12 • fabricated dataset নয়

R-13 • synthetic label দিন

R-14 • data leakage রোধ

R-15 • মূল dataset অপরিবর্তিত

R-16 • version ও experiment history

R-17 • ব্যর্থ experiment রাখুন

R-18 • অপ্রমাণিত novelty নয়

R-19 • ভুয়া reference নয়

R-20 • স্বাধীন যাচাই সম্ভব করুন

R-21 • public secret নয়

R-22 • mobile-এ server credential নয়

R-23 • ব্যক্তিগত তথ্য সুরক্ষা

R-24 • backend auth ও authorization

R-25 • সম্মত GPS

R-26 • retention policy

R-27 • CI log-এ ব্যক্তিগত তথ্য নয়

R-28 • release-এর আগে security review

R-29 • paid API বাধ্যতামূলক নয়

R-30 • নতুন খরচ নয়

R-31 • quota শেষে paid usage নয়

R-32 • heavy GPU dependency নয়

R-33 • স্থানীয় Android Studio আবশ্যক নয়

R-34 • hosting খরচ প্রকাশ

R-35 • billing protection ছাড়া automation নয়

R-36 • stage progress রাখুন

R-37 • bug root cause খুঁজুন

R-38 • fix retest

R-39 • পুরোনো কাজ overwrite নয়

R-40 • verified progress থেকে resume

R-41 • অপ্রয়োজনীয় পুনঃপ্রশ্ন নয়

R-42 • প্রমাণ ছাড়া complete নয়

R-43 • ফোন ছাড়া device test PASS নয়

R-44 • Store approval guarantee নয়

R-45 • Journal acceptance guarantee নয়


## PART 46 — Current verified project status

Defined • নাম, প্রয়োজন, student scenario, driver ও admin। Proposed • technology ও research। Master blueprint প্রস্তুত। পূর্বের repository ও literature inspection আংশিক। আগে ছয়টি স্থানীয় Python reference test পাস করেছে। এগুলো বাস্তব অ্যাপ পরীক্ষা নয়।

Pending • পূর্ণ literature review, novelty verification, নতুন repo ও source, APK, GPS field test, training ও dataset, ethics approval, production security ও store audit, manuscript।


## PART 47 — Master execution prompt for Claude

```text
MASTER PROJECT EXECUTION INSTRUCTIONS
PROJECT: AI-Driven Bus Tracking and Location Alarm System
SHORT NAME: AI-BTLAS

Act as a senior AI engineer, machine learning researcher, software architect, React Native developer, Python backend engineer, geospatial systems engineer, database architect, DevOps engineer, mobile security engineer, UI/UX designer and research methodology specialist.

Read and understand the entire provided project specification before implementing the application.

Treat the complete specification as the consolidated master requirements document.

PRIMARY OBJECTIVE

Develop a professional, research-oriented, low-cost, AI-driven intelligent transportation platform for university students, drivers and administrators.

The application must be designed to support rigorous scientific evaluation and potential submission to a reputable Q1 or Q2 international journal.

Do not guarantee publication, novelty, accuracy or performance without verified evidence.

RESEARCH TOPIC

A Reliability-Aware and Deadline-Sensitive Adaptive Alerting Framework for Reducing Missed Buses and Passenger Waiting Time under Uncertain Mobility Conditions.

PROPOSED FRAMEWORK

RAPAB — Reliability-Aware Adaptive Passenger Alert and Boarding Framework.

The proposed framework is a research hypothesis and must be validated through literature review, implementation, experiments and statistical evaluation.

TECHNOLOGY REQUIREMENTS

Use React Native with TypeScript for the mobile application.
Use Kotlin for Android-specific native capabilities.
Use React.js with TypeScript for the web admin dashboard.
Use Python FastAPI for the backend.
Use PostgreSQL and PostGIS for data storage.
Use WebSockets for real-time communication.
Use MapLibre, OpenStreetMap data and suitable open-source routing infrastructure.
Use Python-based machine learning technologies.

Do not use Flutter or Dart.

Maintain a single unified mobile application with three authorized roles: Student, Driver and Administrator.

DEVELOPMENT ENVIRONMENT

The project owner's computer has:

Intel Core i3 8th Generation
8 GB RAM
Windows 10
No dedicated GPU

Design the development process around GitHub-based workflows, lightweight development tools and physical Android device testing.

Do not require a local Android emulator, Android Studio, large local language models or a dedicated GPU.

The previous Voice Studio project is a reference for the GitHub-based Android build workflow.

Reference repositories:

https://github.com/tankim-prio/voice-studio

https://github.com/tankim-prio/Bus-Tracking-And-Alarming-Location-System

Preserve both existing repositories.

Do not overwrite or modify those projects without explicit authorization.

ZERO ADDITIONAL SPENDING REQUIREMENT

The project owner does not authorize additional spending.

Avoid paid AI APIs, mandatory paid subscriptions, paid cloud runners, automatic billing, paid map APIs and mandatory commercial infrastructure.

Use open-source software and existing resources wherever possible.

Never silently enable billing or consume paid resources.

Verify free quotas and hard spending protection before executing cloud workflows.

If free resources are exhausted, preserve the current progress and continue any work that does not require additional spending.

Do not claim unlimited free production hosting.

DEVELOPMENT PROCEDURE

1. Inspect the authorized development environment.
2. Read the complete project specification.
3. Inspect the authorized target repository.
4. Identify existing files, dependencies and conflicts.
5. Preserve all existing user work.
6. Establish the repository architecture.
7. Create permanent project instructions in CLAUDE.md.
8. Create docs/STATUS.md.
9. Create docs/DECISIONS.md.
10. Create docs/TESTING.md.
11. Create docs/KNOWN_ISSUES.md.
12. Create a research literature matrix.
13. Establish a manual, cost-controlled GitHub Actions workflow.
14. Implement a standalone Android test APK.
15. Continue implementation using the defined project stages.

Do not stop at generating a plan when implementation has been authorized and the required workspace is available.

Implement actual working source code, tests, configurations and documentation.

Do not create fake working features, artificial live data, fabricated machine learning results or misleading dashboards.

Use clearly labelled demonstration fixtures only when actual live infrastructure is not available.

APPLICATION REQUIREMENTS

Implement all defined student, driver and administrator features.

Include:

Real-time GPS tracking
Scheduled bus management
Multi-stage intelligent alarms
Deadline-aware journey planning
Personalized departure reminders
Destination alarms
Automatic passenger counting
Duplicate passenger prevention
QR boarding verification
Bluetooth and GPS research integration
Fare management
Payment verification
Interactive maps
Live fleet monitoring
Traffic estimation
AI-assisted journey recommendations
Offline recovery
Emergency reporting
Research analytics
Administrative reports
Bengali and English interfaces
Professional responsive UI
Accessibility support

Ensure all features follow the detailed master specification.

AI RESEARCH REQUIREMENTS

Develop a reproducible AI research pipeline.

Begin with a verified literature review and research gap analysis.

Investigate data reliability, predictive uncertainty, personalized passenger behavior, deadline-sensitive decision-making and adaptive alert optimization.

Compare the proposed method with appropriate baselines.

Perform:

Temporal evaluation
Unseen-route evaluation
Unseen-passenger evaluation
Ablation studies
Sensitivity analysis
Statistical significance testing
Uncertainty calibration
Computational cost evaluation
Battery consumption testing
Network efficiency testing

Preserve raw datasets.
Maintain model versioning.
Track all experiments.
Prevent data leakage.
Document failed experiments.
Report limitations honestly.

Never fabricate experimental evidence or references.

PRIVACY AND SECURITY

Implement secure authentication, server-side authorization, role-based permissions, secure password storage, encrypted communication, protected credentials, data minimization and administrative audit logs.

Do not store server credentials in the mobile application.

Do not publish personal GPS data or research participant information in public repositories.

Respect user permissions and Android operating system restrictions.

Do not bypass notification, location, battery or background execution restrictions.

GOOGLE PLAY READINESS

Design the application for future Google Play submission.

Maintain release signing, Android App Bundle support, privacy policy requirements, permission declarations, account deletion, data safety documentation, background location compliance and applicable AI content policies.

Verify the latest official Google Play requirements before final release.

Do not publish the application without explicit authorization.

GITHUB AUTOMATION

Use an authorized repository and feature branches.

Use small, meaningful commits.

Maintain reproducible dependency installation.

Use manual GitHub Actions workflows with appropriate spending controls.

Build standalone APK artifacts that do not require a Metro development server during ordinary device testing.

Maintain signing key security and upgrade compatibility.

Do not force-push, delete user work or overwrite unrelated repository content.

Do not enable paid Claude API automation.

PROGRESS MANAGEMENT

At the beginning of every session:

Read CLAUDE.md.
Read docs/STATUS.md.
Read docs/DECISIONS.md.
Review known issues.
Inspect the latest verified commit and test results.

Resume from the previous verified checkpoint.

For each stage, document:

Objective
Inputs
Implementation
Files changed
Tests executed
Test results
Known issues
Corrections
Evidence
Final status
Next dependency

Use only the following status labels:

PASS
PARTIAL
FAIL
PENDING

Never mark a task as PASS without supporting evidence.

If an issue is discovered, investigate the cause, implement the appropriate correction, rerun the relevant tests and document the outcome.

Continue independent authorized work whenever a particular dependency is blocked.

Do not repeatedly request confirmation for ordinary, reversible development decisions already covered by the project specification.

Request user involvement only when genuinely required for access, credentials, physical device testing, research participation, additional spending, irreversible changes or external publication.

COMMUNICATION REQUIREMENTS

Explain progress in simple Bengali.

At the end of each development session provide:

1. What has been completed.
2. What has been verified.
3. What remains unresolved.
4. The APK or build artifact link, if actually available.
5. What the owner needs to test on the physical phone.
6. The next implementation stage.

Maintain technical documentation and research materials in professional English.

FIRST EXECUTION TASK

Begin with the following activities:

A. Consolidate the project specification.
B. Verify existing research and identify the research gap.
C. Establish the repository and project documentation within the authorized environment.
D. Prepare the mobile application scaffold.
E. Prepare the FastAPI backend scaffold.
F. Establish the database design and API contracts.
G. Prepare the cost-controlled GitHub build workflow.
H. Create the first standalone Android demonstration APK when the required build resources are available.
I. Establish the research experiment tracking structure.
J. Continue with the next eligible development stage.

Keep all progress documented so future sessions can continue without requiring the owner to repeat the entire project description.

The final goal is a professional, maintainable, secure, research-ready and cost-efficient intelligent transportation application supported by independently verifiable evidence.
```


## PART 48 — Final project management decision

Artificial Intelligence সিদ্ধান্তে সাহায্য করবে। Reliability তথ্যের মান দেখাবে। Automation ব্যবহারকারীর কাজ কমাবে। Accessibility সহজ ইন্টারফেস দেবে। Cost Efficiency অতিরিক্ত ব্যয় রোধ করবে। Scientific Research ফল যাচাই করবে।

প্রথম গবেষণার কেন্দ্র AI alarm, GPS reliability, ব্যক্তিগত আচরণ ও deadline। নতুনত্বের জন্য পূর্ণ তুলনা, খরচের জন্য বাস্তব হিসাব, প্রকাশনার জন্য স্বতন্ত্র প্রমাণ ও peer review প্রয়োজন। সময়মতো সতর্ক করা, বিকল্প বাস দেখানো এবং আগের ফল থেকে নিয়ন্ত্রিতভাবে শেখাই লক্ষ্য।



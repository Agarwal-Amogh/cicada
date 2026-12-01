# Gold set review

This is the answer key the AI tagger is graded against. Check each row and send corrections by id in chat, for example:
`d017: emotions add anxious` · `t032: mood -1` · `d040: people remove Om`

## Labelling rules
- **mood**: how the writer feels overall, −2 very bad … 2 very good. If a mood was tapped, mood = tapped − 3 (shown as *(tapped N)*).
- **energy**: −2 drained … 2 wired.
- **emotions** (max 5): happy, calm, relieved, proud, grateful, hopeful, excited, energetic, motivated, focused, loved, confident, surprised, nostalgic, anxious, scared, stressed, overwhelmed, sad, hurt, lonely, disappointed, confused, jealous, ashamed, frustrated, irritated, angry, guilty, tired, exhausted, bored. Only the writer's own feelings. A negated feeling ("not stressed") is not listed.
- **triggers** (max 5): deadline, exam, late night, family, placements, noise, disagreement, money, health, social media, relationship, work, commute, comparison, travel.
- **people**: names as written, plus Mum, Dad, Didi, Bhaiya, roommate, boss when those words appear.
- **test** entries are the held-out exam: correct them now; after scoring starts they are frozen.

## dev (100)

| id | text | mood | energy | emotions | triggers | people |
|---|---|---|---|---|---|---|
| d001 | my roommate snores like a tractor. 3rd night of no sleep | -1 | -2 | irritated, exhausted | noise, late night | roommate |
| d002 | presentation went well yaar 😊 | 1 | 1 | happy |  |  |
| d003 | Had my third technical interview of the placement season today. the first two went badly and I'd honestly started believing I just wasn't good enough. this one was different, the interviewer was patient and let me think out loud, and I solved both questions. no result yet, they said by Friday. trying not to get my hopes up but I walked out smiling and called Papa from the parking lot. | 1 | 1 | hopeful, happy, anxious | placements | Dad |
| d004 | aaj bahut gussa aaya Shreya pe, usne meri notes bina pooche le li aur kho di | -1 | 0 | angry, disappointed |  | Shreya |
| d005 | Library till 6. Dinner at mess. | 0 | 0 |  |  |  |
| d006 | missing home. hostel feels empty on weekends *(tapped 2)* | -1 | -1 | lonely, sad | family |  |
| d007 | mock test mein 42/100 aaye, Aarav got 78. why am I like this | -2 | -1 | disappointed, sad, jealous | exam, comparison | Aarav |
| d008 | honestly not nervous about tomorrow's interview. prepared enough, whatever happens happens | 1 | 0 | calm, confident | placements |  |
| d009 | neend nahi aa rahi | -1 | -1 | tired | late night |  |
| d010 | Bhaiya got engaged!! whole family on video call screaming lol | 2 | 2 | excited, happy | family | Bhaiya |
| d011 | pura din internship ka kaam. manager ne subah 10 baje ek report di aur bola EOD tak chahiye, phir 4 baje requirements change kar di. I literally had to redo half of it. raat 9 baje submit kiya. ghar aake bhi laptop khola kyunki Slack pe pings aa rahe the. I don't know if this is normal for interns ya sirf meri team aisi hai. thak gayi hoon aur thoda frustrated bhi. | -1 | -2 | exhausted, frustrated | work, deadline |  |
| d012 | Spent the evening with Nani, she taught me her achaar recipe. felt so loved | 2 | 0 | loved, happy | family |  |
| d013 | bohot khush hun aaj | 2 | 1 | happy |  |  |
| d014 | I wasn't even angry when Kunal forgot, just tired of always being the one who remembers | -1 | -1 | disappointed |  | Kunal |
| d015 | Found out Tanmay and the others went for the trip without telling me. that actually hurt | -1 | 0 | hurt |  | Tanmay |
| d016 | Gate qualify ho gaya!!! mummy papa dono rone lage *(tapped 5)* | 2 | 2 | excited, proud, happy | exam, family | Mum, Dad |
| d017 | Bus broke down halfway. walked 2km in the heat to reach the exam hall with 5 mins to spare | -1 | -1 | stressed, tired | commute, exam |  |
| d018 | Insta pe sabki Goa trip ki stories dekh ke I feel so left out | -1 | -1 | lonely, sad, jealous | social media, comparison |  |
| d019 | Gym at 6am. Feeling unstoppable. | 2 | 2 | energetic, motivated | health |  |
| d020 | Dad and I argued about my career again. he wants govt job, I want design. dinner was silent | -1 | -1 | sad, frustrated | family, disagreement | Dad |
| d021 | Pooja di ki shaadi ke liye ghar ja rahi hun, 18 ghante ki train hai | 1 | 0 | excited | travel, family | Pooja |
| d022 | Took the day off from everything. woke up late, made proper filter coffee, read half of a novel on the balcony while it rained. didn't open instagram once, didn't check the placement group, didn't reply to anyone except Mom. it's strange how calm I feel when I just stop. tomorrow it's back to normal but today was mine, and honestly I really needed it. *(tapped 4)* | 1 | -1 | calm |  | Mum |
| d023 | kal viva hai, darr lag raha | -1 | 0 | anxious, scared | exam |  |
| d024 | Nikhil keeps calling me at 1am to talk about his breakup. I love him but I need sleep | -1 | -1 | tired | late night | Nikhil |
| d025 | result aaya, 8.9 CGPA. not bad at all, khud pe proud hun | 2 | 1 | proud, happy | exam |  |
| d026 | Wednesday. Nothing much. | 0 | 0 |  |  |  |
| d027 | the hostel guys were blasting music till 3. I have an 8am lab. kill me | -1 | -2 | irritated, tired | noise, late night |  |
| d028 | Ananya se breakup ho gaya. kuch samajh nahi aa raha | -2 | -1 | sad, confused | relationship | Ananya |
| d029 | Got rejected from the final round. that was the one I really wanted. *(tapped 1)* | -2 | -1 | disappointed, sad | placements |  |
| d030 | Shopping with Didi, so much fun | 2 | 1 | happy | family | Didi |
| d031 | ghar pe har din ek hi baat, padhai karo padhai karo. pagal ho jaungi | -1 | -1 | frustrated | family |  |
| d032 | Volunteered at the animal shelter with Ira. tired legs, full heart | 2 | -1 | happy, tired |  | Ira |
| d033 | aaj bilkul bhi stressed nahi hun, exams khatam!! | 2 | 1 | relieved, happy | exam |  |
| d034 | Went to the doctor finally about the stomach pain I've had for two weeks. she said it's probably gastritis from skipping meals and living on coffee and maggi during exams. got a list of things to avoid and medicines for a month. kind of embarrassing that I let it get this bad. Mum is going to lecture me so much when she finds out. need to actually eat breakfast from now on. | -1 | -1 | guilty, ashamed | health | Mum |
| d035 | paise ki tension, as usual | -1 | 0 | stressed | money |  |
| d036 | Priyanka and Sid are fighting again and I'm stuck in the middle as always | -1 | 0 | frustrated | disagreement | Priyanka, Sid |
| d037 | So bored. Nothing to do. | -1 | -1 | bored |  |  |
| d038 | night canteen pe Yash aur main 2 baje tak baithe, life ki baatein. best night of the sem | 2 | 1 | happy | late night | Yash |
| d039 | Classes 9 to 4. came back, cooked, will sleep early. *(tapped 3)* | 0 | 0 |  |  |  |
| d040 | Mujhe lagta hai main sabse peeche reh gaya hun. sab placed hai except me | -2 | -1 | sad | placements, comparison |  |
| d041 | finally finished the 40 page lit review. proud of me | 2 | 0 | proud, relieved |  |  |
| d042 | Maa se baat hui, sab theek hai ghar pe. sukoon mila | 1 | 0 | calm, relieved | family | Mum |
| d043 | Not lonely, just alone. there's a difference and today I liked it | 1 | 0 | calm |  |  |
| d044 | scrolled twitter for 3 hours instead of studying for the quiz. classic | -1 | -1 | guilty | social media, exam |  |
| d045 | Aaj Kartik ka birthday tha toh hum sab Hauz Khas gaye. pehle cafe, phir lake ke paas baithe, phir somehow late night tak walk kiya. I laughed so much that my stomach hurts. Itne time baad sab ek saath the, Kriti, Om, Sneha, sab. bas metro ka last train miss ho gaya toh auto mein 400 rupaye gaye but worth it. aise din aur chahiye life mein. | 2 | 1 | happy | late night | Kartik, Kriti, Om, Sneha |
| d046 | Anxious for no reason today. | -1 | 0 | anxious |  |  |
| d047 | boss ne sabke saamne daant diya, mistake meri thi bhi nahi | -2 | -1 | angry | work | boss |
| d048 | Mum's surgery went fine. doctors said she'll be home by Sunday. I can breathe again | 1 | -1 | relieved | health, family | Mum |
| d049 | submitted the internship application to the research lab. fingers crossed *(tapped 4)* | 1 | 1 | hopeful | work |  |
| d050 | kuch khaas nahi, normal din | 0 | 0 |  |  |  |
| d051 | Two exams in one day. brain fried. | -1 | -2 | exhausted | exam |  |
| d052 | Vikram bhaiya ne help kari for my resume, he's so sweet | 1 | 0 | grateful | placements | Vikram, Bhaiya |
| d053 | Everyone kept asking me if I was nervous about moving to Bangalore for the internship. I'm really not. if anything I'm excited. new city, my own room, a stipend that's actually mine. Mum packed enough theplas to last a year and Dad gave me the whole 'be careful with money' talk twice. the flight is at 6am tomorrow so I should sleep but I keep checking my bag. can't wait. | 2 | 2 | excited | travel, work | Mum, Dad |
| d054 | itni garmi aur light bhi nahi hai. pankha band, padhai band | -1 | -1 | irritated |  |  |
| d055 | dentist tomorrow 😬 | -1 | 0 | anxious | health |  |
| d056 | Kavya told me my presentation was the best in class. I've been smiling all evening | 2 | 1 | happy, proud |  | Kavya |
| d057 | hostel mein sab ghar chale gaye, I'm the only one left. bohot akela lag raha | -1 | -1 | lonely |  |  |
| d058 | Lost my wallet in the metro. ID, cards, 2000 cash. what a day | -2 | -1 | frustrated | money, commute |  |
| d059 | Papa ki job chali gayi. ghar mein sab chup hain *(tapped 2)* | -1 | -1 | anxious, sad | family, work | Dad |
| d060 | Started the 30 day coding challenge. day 1 done, feeling motivated for once | 1 | 1 | motivated |  |  |
| d061 | mood off hai bas | -1 | -1 | sad |  |  |
| d062 | Snapped at Mum over nothing. she was just asking if I ate. feel awful about it | -1 | -1 | guilty | family | Mum |
| d063 | Rahul ke saath Rishikesh trip plan ho gaya!! agle hafte nikal rahe hain | 2 | 2 | excited | travel | Rahul |
| d064 | I have a DSA quiz monday, the OS assignment due tuesday, the club event I'm organising on wednesday, and my cousin's engagement thursday which I can't skip because family. I made a timetable and it has no gaps for sleeping. I know I took on too much. every time someone asks me 'how are you' I want to laugh. just need to survive this week. | -1 | -1 | overwhelmed, stressed | exam, deadline, family |  |
| d065 | tension nahi, sab sorted hai | 1 | 0 | calm |  |  |
| d066 | the 2 hour commute is killing me. 4 hours daily just on the train | -1 | -2 | exhausted | commute |  |
| d067 | Divya ne bola main hamesha late aata hun, aur phir badi behes ho gayi | -1 | 0 | irritated | disagreement | Divya |
| d068 | Best birthday ever. roommate surprised me with a cake at midnight and the whole floor sang *(tapped 5)* | 2 | 2 | happy, loved, surprised |  | roommate |
| d069 | Linkedin pe sab internships post kar rahe hain aur main yahan sem 4 mein kuch bhi nahi. feeling so behind | -1 | -1 | anxious | social media, comparison |  |
| d070 | productive day, cleared my inbox | 1 | 1 | focused |  |  |
| d071 | Didn't feel guilty about skipping the party. I needed that sleep. | 1 | 0 | calm |  |  |
| d072 | Aaj Arjun aur Meera ke saath chhole bhature, phir movie. full paisa vasool din | 2 | 1 | happy |  | Arjun, Meera |
| d073 | sleepless again, 4am, mind won't stop | -1 | -2 | anxious, exhausted | late night |  |
| d074 | Aaj ka interview bahut bura gaya. They asked me about my final year project aur main blank ho gayi, jo cheez maine khud banayi woh bhi explain nahi kar payi. HR ne bola we'll let you know, matlab no. Ghar aake Didi ko call kiya, usne bola ek interview se kuch nahi hota, but abhi bhi andar se bura lag raha hai. kal ek aur hai, dekhte hain. *(tapped 2)* | -1 | -1 | disappointed, sad | placements | Didi |
| d075 | Ishita lent me her notes before the midsem, total lifesaver | 1 | 0 | grateful | exam | Ishita |
| d076 | bahut neend aa rahi hai | -1 | -2 | tired |  |  |
| d077 | Fight with Rhea about where we're going. she wants Goa, I want the hills. it's not that deep but it got heated | -1 | 0 | irritated | disagreement, travel | Rhea |
| d078 | old school photos. miss those days | 0 | 0 | nostalgic |  |  |
| d079 | ghar se 50 call aaye kyunki I didn't pick up once. mummy was so worried lol | 0 | 0 |  | family | Mum |
| d080 | It's been three months since I moved to Pune for the job and I still eat dinner alone most nights. the people at work are nice but they all have their own lives and plans. I call home every evening and pretend everything is great so Mum doesn't worry. weekends are the worst. I went to a café today just to be around people. I know it gets better, everyone says so. | -1 | -1 | lonely, sad, hopeful | work | Mum |
| d081 | Bahut dino baad gym gaya, body dard kar rahi hai but mazaa aaya | 1 | 0 | happy | health |  |
| d082 | Grateful for this weather today. | 1 | 0 | grateful |  |  |
| d083 | Siddharth posted his offer letter and I'm happy for him, really. but also I feel like garbage | -1 | -1 | sad, jealous, ashamed | comparison, placements | Siddharth |
| d084 | Mujhe Karan pe gussa nahi hai, I just need some space | -1 | -1 |  |  | Karan |
| d085 | Long day but okay. sem registration done, ID card collected. *(tapped 3)* | 0 | -1 |  |  |  |
| d086 | late night maggi with roommate, best part of hostel life | 2 | 0 | happy | late night | roommate |
| d087 | presented my research poster at the conference today. hands were shaking but I did it | 2 | 1 | proud |  |  |
| d088 | Kal se diet start, aaj last time pizza 🍕 promise | 0 | 0 |  | health |  |
| d089 | Energetic all day after that 9 hour sleep. who knew | 1 | 2 | energetic, happy |  |  |
| d090 | Placement cell ne aaj shortlist nikali aur mera naam teen companies mein hai! Abhi tak believe nahi ho raha. pichle mahine tak I was so sure ki kuch nahi hoga, har din compare karti thi apne aap ko Tanya aur Mehak se. Ab lag raha hai ki mehnat kaam aa rahi hai. Kal se proper prep, DSA revise, mock interviews with Mehak. Mummy ko bataya toh bolin 'maine kaha tha na'. | 2 | 1 | happy, hopeful, motivated, surprised | placements | Tanya, Mehak, Mum |
| d091 | Called Dad. He sounded tired. | 0 | 0 |  |  | Dad |
| d092 | Aaj kuch nahi kiya, bas pada raha. bore ho gaya | -1 | -2 | bored |  |  |
| d093 | my phone screen cracked and repair is 6k. there goes my month's budget | -1 | 0 | frustrated | money |  |
| d094 | Pehli baar Didi ke bina flight li, airport pe thoda scared tha but I managed | 1 | 0 | anxious, proud, scared | travel | Didi |
| d095 | Group chat drama again. I muted it. not dealing with this | -1 | 0 | irritated | social media, disagreement |  |
| d096 | Not even tired after the 12 hr shift, adrenaline maybe. first week at the hospital internship *(tapped 4)* | 1 | 1 | energetic | work |  |
| d097 | Bas class, khana, sona. Aaj ka update. | 0 | 0 |  |  |  |
| d098 | Neha didn't text back all day. probably busy. probably. | -1 | 0 | anxious |  | Neha |
| d099 | Pehle lagta tha main kabhi focus nahi kar paungi but aaj 3 ghante straight padha without phone | 2 | 1 | focused, proud |  |  |
| d100 | Aditi and I made up after the argument. we both said sorry. good night | 1 | 0 | relieved | disagreement | Aditi |

## test (50)

| id | text | mood | energy | emotions | triggers | people |
|---|---|---|---|---|---|---|
| t001 | cant sleep again, 2am and still scrolling insta reels. hate this | -1 | -1 | frustrated, tired | late night, social media |  |
| t002 | viva tomorrow aur kuch yaad nahi ho raha 😭 | -1 | 0 | anxious, stressed | exam |  |
| t003 | Good day. | 1 | 0 | happy |  |  |
| t004 | Riya and I finally sorted out the fight from last week. she apologised, I apologised, we got momos after. feeling lighter | 1 | 0 | relieved, happy | disagreement | Riya |
| t005 | mummy ne phir se shaadi wali baat chhed di. gussa aa raha hai bht | -1 | 0 | angry | family | Mum |
| t006 | placement season officially kicked off today. first company only took 9 people out of 140 who sat for the test and I wasn't one of them. Kabir got through, which I'm genuinely happy for, but I couldn't stop checking everyone's linkedin afterwards and comparing. it's only the first company, I know that. still sat in the library for an hour doing nothing. tomorrow I'll redo the aptitude sheets and try again. | -1 | -1 | disappointed, jealous | placements, comparison, social media | Kabir |
| t007 | not stressed about the quiz at all honestly, I actually studied this time | 1 | 0 | calm, confident | exam |  |
| t008 | boring day. classes, canteen, hostel. same old | 0 | -1 | bored |  |  |
| t009 | Went to the bank to update KYC. Took 40 minutes. | 0 | 0 |  |  |  |
| t010 | Arjun ke saath chai pe gaye, bohot hasi mazaak hua *(tapped 4)* | 1 | 1 | happy |  | Arjun |
| t011 | metro was packed, stood the whole way from Rajiv Chowk | -1 | -1 | tired | commute |  |
| t012 | thak gaya yaar | -1 | -1 | tired |  |  |
| t013 | assignment submit ho gaya finally 11:58 pm pe lol | 1 | -1 | relieved | deadline, late night |  |
| t014 | papa ki tabiyat theek nahi hai, BP high tha. hospital gaye the *(tapped 2)* | -1 | -1 | anxious | health, family | Dad |
| t015 | Ishaan cancelled on me AGAIN. third time this month. whatever | -1 | 0 | irritated, disappointed |  | Ishaan |
| t016 | roommate ka alarm subah 5 baje se baj raha hai aur woh uth hi nahi raha | -1 | -1 | irritated | noise | roommate |
| t017 | Feeling really grateful for Didi today. she sent me money without me even asking and called just to check in. | 2 | 0 | grateful, loved | family, money | Didi |
| t018 | lowkey proud of myself. ran 5k without stopping | 2 | 1 | proud | health |  |
| t019 | Internship ka first day tha. office was huge, sab log bahut friendly the, manager ne kaha take your time settling in. kal se real kaam start | 1 | 1 | happy | work |  |
| t020 | exam kal. padhai zero. | -1 | 0 | stressed | exam |  |
| t021 | Didn't feel lonely tonight for once. Sanya came over with dal chawal and we watched old songs on youtube | 1 | 0 | happy |  | Sanya |
| t022 | aaj ka din bahut lamba tha. subah 7 baje ki bus pakdi, college pahuch ke pata chala lab cancel ho gayi, kisi ne group pe bataya hi nahi. phir 3 ghante library mein baitha DBMS ka assignment karne, Neha aur Pranav bhi the. shaam ko ghar aake mummy ne poocha khana khaya ki nahi aur mujhe yaad aaya maine kuch khaya hi nahi tha poore din. ab sirf sona hai, kal subah phir wahi bus. | -1 | -2 | tired, frustrated | commute, deadline | Neha, Pranav, Mum |
| t023 | I'm not angry with Dad, just disappointed he didn't come for the fest | -1 | 0 | disappointed | family | Dad |
| t024 | had rajma for lunch. laundry done. | 0 | 0 |  |  |  |
| t025 | GOT THE OFFER!!! 12 LPA. called maa first, she cried 😭❤️ *(tapped 5)* | 2 | 2 | excited, happy, proud | placements, family | Mum |
| t026 | aaj gym nhi gaya, bas lete lete reels dekhta raha. guilty feel ho raha hai | -1 | -1 | guilty | social media, health |  |
| t027 | Tanvi said I'm always comparing my marks with hers. maybe she's right. idk | -1 | 0 | sad | comparison | Tanvi |
| t028 | Rain. chai. Peace. | 1 | -1 | calm |  |  |
| t029 | bhai paise khatam ho gaye mahine ke 10 din pehle hi, literally surviving on maggi now | -1 | 0 | stressed | money |  |
| t030 | Train mein 14 ghante, upper berth, saamne wale uncle ka kharrata. but window seat ki chai >>> everything | 1 | -1 | happy | travel, noise |  |
| t031 | everything feels like too much right now. sem exams start in 9 days, the minor project report is due on friday and nobody in my group has written a single line, and at home everyone is busy with Bhaiya's wedding prep so every call is about lehenga colours and caterers. I love them but I can't keep up with any of it. I slept 4 hours last night and I still feel behind on everything *(tapped 1)* | -2 | -2 | overwhelmed, exhausted | exam, deadline, family | Bhaiya |
| t032 | Not bored at all in the weekend workshop, surprisingly. learnt arduino basics, built a tiny buzzer thing | 1 | 1 | happy |  |  |
| t033 | Zoya ne mera message seen karke chhod diya. overthinking mode on | -1 | 0 | anxious | relationship | Zoya |
| t034 | lecture cancelled | 0 | 0 |  |  |  |
| t035 | focused study session with Kriti, 4 hrs, phones in the other room. feels good to actually get stuff done | 1 | 1 | focused, happy |  | Kriti |
| t036 | Aditya and I talked properly for the first time in weeks. long distance is harder than I thought, especially with his shifts and my classes never lining up. he said he feels like I've stopped trying, and that hurt because I've been trying so hard. we didn't fight though. we just agreed to call every sunday no matter what. I miss him a lot. I feel a little lonely but also kind of hopeful? | 0 | -1 | sad, lonely, hopeful, hurt | relationship | Aditya |
| t037 | padhai mein mann nahi lag raha, bas bore ho raha hun | -1 | -1 | bored |  |  |
| t038 | Kal se tension nahi lena hai. results aa gaye, pass ho gaya sab mein 🙏 | 2 | 1 | relieved, grateful | exam |  |
| t039 | Normal day. College, then helped Mom with groceries. *(tapped 3)* | 0 | 0 |  |  | Mum |
| t040 | the hostel wifi is down again and I have a submission at midnight. great. just great. | -1 | 0 | frustrated, stressed | deadline |  |
| t041 | Harsh ne class ke saamne mera joke bana diya, sab hase. bura laga | -1 | 0 | sad, hurt, ashamed |  | Harsh |
| t042 | first salary credited today!! took Mummy and Papa out for dinner. felt so grown up | 2 | 1 | proud, happy | work, family, money | Mum, Dad |
| t043 | headache since morning ugh | -1 | -1 | irritated | health |  |
| t044 | group project mein Rohan ne kuch kaam nahi kiya aur credit sabse zyada le gaya. seriously frustrated | -1 | 0 | frustrated |  | Rohan |
| t045 | auto wale ne 200 maange 3 km ke liye. ladai ho gayi | -1 | 0 | angry | commute, money, disagreement |  |
| t046 | Sunday tha toh socha full rest karungi but Didi ka call aaya ki uski friend ki shaadi mein help chahiye. went there at 11, did mehendi setup, decorations, sab kuch. honestly I was kinda irritated at first but by evening sab itna fun ho gaya, dance kiya, khana was amazing. ab pair dard kar rahe hain but dil khush hai. weekend well spent I guess | 1 | -1 | happy, tired, irritated | family | Didi |
| t047 | can't focus. too many tabs open, too many thoughts | -1 | 0 | overwhelmed |  |  |
| t048 | Meera ke ghar dinner, uski mummy ke haath ka khana 😍 *(tapped 4)* | 1 | 0 | happy |  | Meera, Mum |
| t049 | No exam stress this week for once, just chilling with Farhan and Dev | 1 | 0 | calm, happy |  | Farhan, Dev |
| t050 | kal 9 baje class hai, alarm laga diya | 0 | 0 |  |  |  |

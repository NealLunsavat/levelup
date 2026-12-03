// NASM Ambush: random pop-quiz encounters during the IT shift.
// Encounter times and questions come from a seeded random, so every device sees the same ones.
import { AMBUSHES_PER_SHIFT } from './rpgMath.js';

// NASM CPT practice questions. `a` is the index of the correct option, `c` the chapter (7th edition)
// it comes from: an ambush only asks about chapters you've finished.
export const QUESTIONS = [
  { id: 'opt-phases', c: 13, q: 'How many phases are in the NASM OPT model?', o: ['3', '4', '5', '6'], a: 2, why: 'Stabilization Endurance, Strength Endurance, Muscular Development, Maximal Strength and Power.' },
  { id: 'opt-p1', c: 13, q: 'Phase 1 of the OPT model is:', o: ['Strength Endurance', 'Stabilization Endurance', 'Power', 'Muscular Development'], a: 1, why: 'Phase 1 is Stabilization Endurance training.' },
  { id: 'opt-p2', c: 13, q: 'Phase 2 of the OPT model is:', o: ['Strength Endurance', 'Maximal Strength', 'Stabilization Endurance', 'Power'], a: 0, why: 'Phase 2 is Strength Endurance, the first phase of the Strength level.' },
  { id: 'opt-p3', c: 13, q: 'Which OPT phase focuses on hypertrophy?', o: ['Phase 1', 'Phase 2', 'Phase 3', 'Phase 5'], a: 2, why: 'Phase 3, Muscular Development, targets maximal muscle growth.' },
  { id: 'opt-p4', c: 13, q: 'Phase 4 of the OPT model is:', o: ['Power', 'Maximal Strength', 'Muscular Development', 'Strength Endurance'], a: 1, why: 'Phase 4 is Maximal Strength training.' },
  { id: 'opt-p5', c: 13, q: 'Phase 5 of the OPT model is:', o: ['Power', 'Stabilization Endurance', 'Maximal Strength', 'Muscular Development'], a: 0, why: 'Phase 5 is Power, the only phase in the Power level.' },
  { id: 'p1-tempo', c: 21, q: 'What resistance training tempo is used in Phase 1?', o: ['1/1/1', 'X/X/X', '2/0/2', '4/2/1'], a: 3, why: 'Slow 4/2/1: 4 s eccentric, 2 s isometric, 1 s concentric.' },
  { id: 'p1-reps', c: 21, q: 'What rep range is used in Phase 1 (Stabilization Endurance)?', o: ['1–5', '6–12', '8–12', '12–20'], a: 3, why: 'Stabilization Endurance uses high reps: 12–20.' },
  { id: 'p1-rest', c: 21, q: 'What rest interval is used in Phase 1?', o: ['0–90 seconds', '2–3 minutes', '3–5 minutes', '5–7 minutes'], a: 0, why: 'Phase 1 rests 0–90 seconds between sets.' },
  { id: 'p2-method', c: 13, q: 'Phase 2 (Strength Endurance) is built around:', o: ['Complex training with plyometrics', 'Supersets of a strength exercise followed by a stabilization exercise', 'Single sets to failure', 'Olympic lifts only'], a: 1, why: 'A strength exercise is immediately followed by a similar stabilization exercise.' },
  { id: 'p3-reps', c: 21, q: 'What rep range is used in Phase 3 (Muscular Development)?', o: ['1–5', '6–12', '12–20', '20–25'], a: 1, why: 'Hypertrophy training uses 6–12 reps at 75–85% of 1RM.' },
  { id: 'p4-load', c: 21, q: 'What intensity is used in Phase 4 (Maximal Strength)?', o: ['50–70% of 1RM', '70–80% of 1RM', '85–100% of 1RM', '30–45% of 1RM'], a: 2, why: 'Maximal Strength uses heavy loads: 85–100% of 1RM for 1–5 reps.' },
  { id: 'p4-rest', c: 21, q: 'What rest interval is used in Phase 4 (Maximal Strength)?', o: ['0–60 seconds', '60–90 seconds', '1–2 minutes', '3–5 minutes'], a: 3, why: 'Heavy loads need 3–5 minutes to recover.' },
  { id: 'p5-load', c: 21, q: 'In Phase 5, the power exercise in each superset is performed at:', o: ['85–100% of 1RM', '30–45% of 1RM (or up to ~10% of body weight)', '65–75% of 1RM', '5% of 1RM'], a: 1, why: 'Power exercises are light and fast: 30–45% of 1RM, or about 10% of body weight for medicine balls.' },
  { id: 'lcs', c: 12, q: 'Lower crossed syndrome typically shows overactive:', o: ['Gluteus maximus and abdominals', 'Hip flexors and erector spinae', 'Hamstrings and anterior tibialis', 'Rhomboids and lower trapezius'], a: 1, why: 'Tight hip flexors and erector spinae, with weak glutes and abs, tilt the pelvis anteriorly.' },
  { id: 'ucs', c: 12, q: 'Upper crossed syndrome is characterized by:', o: ['Flat feet and knee valgus', 'Forward head and rounded shoulders', 'Excessive low-back arch', 'Feet turning out'], a: 1, why: 'Tight pecs and upper traps with weak deep neck flexors and mid/lower traps.' },
  { id: 'pds', c: 12, q: 'Pronation distortion syndrome is characterized by:', o: ['Forward head', 'Rounded shoulders', 'Flat feet and knees moving inward', 'An arched low back'], a: 2, why: 'Excessive foot pronation with knee adduction and internal rotation.' },
  { id: 'ohsa-valgus', c: 12, q: 'In the overhead squat assessment, knees caving inward suggest which muscle is likely overactive?', o: ['Gluteus medius', 'Adductor complex', 'Anterior tibialis', 'Rectus abdominis'], a: 1, why: 'Overactive adductors (and TFL) with underactive glute medius/maximus.' },
  { id: 'ohsa-lean', c: 12, q: 'Excessive forward lean in the overhead squat suggests which muscle is likely overactive?', o: ['Gluteus maximus', 'Erector spinae', 'Hip flexor complex', 'Anterior tibialis'], a: 2, why: 'Overactive hip flexors, soleus and gastrocnemius; underactive glute max, erector spinae and anterior tibialis.' },
  { id: 'ohsa-arms', c: 12, q: 'Arms falling forward in the overhead squat suggests which muscle is likely overactive?', o: ['Latissimus dorsi', 'Lower trapezius', 'Rhomboids', 'Rotator cuff'], a: 0, why: 'Overactive lats, teres major and pecs; underactive mid/lower traps, rhomboids and rotator cuff.' },
  { id: 'ohsa-arch', c: 12, q: 'A low back that arches in the overhead squat suggests which muscle is likely underactive?', o: ['Erector spinae', 'Hip flexor complex', 'Latissimus dorsi', 'Gluteus maximus'], a: 3, why: 'Underactive glute max, hamstrings and intrinsic core; overactive hip flexors, erector spinae and lats.' },
  { id: 'ohsa-feet', c: 12, q: 'Feet turning out in the overhead squat suggests which muscle is likely overactive?', o: ['Soleus', 'Medial gastrocnemius', 'Gracilis', 'Popliteus'], a: 0, why: 'Overactive soleus, lateral gastrocnemius and short head of the biceps femoris.' },
  { id: 'recip-inhib', c: 7, q: 'Reciprocal inhibition is:', o: ['A tight muscle reducing drive to its antagonist', 'The agonist contracting while the antagonist relaxes', 'Tension causing the same muscle to relax', 'Synergists taking over for a weak prime mover'], a: 1, why: 'Contracting the agonist causes its functional antagonist to relax, allowing movement.' },
  { id: 'altered-ri', c: 7, q: 'Altered reciprocal inhibition is:', o: ['A tight agonist reducing neural drive to its functional antagonist', 'Normal relaxation of the antagonist', 'A joint losing its normal motion', 'Tension sensed by the Golgi tendon organ'], a: 0, why: 'A tight (overactive) muscle decreases neural drive to its opposing muscle.' },
  { id: 'synergistic', c: 7, q: 'Synergistic dominance occurs when:', o: ['The prime mover overpowers its synergists', 'Synergists take over for a weak or inhibited prime mover', 'Two muscles contract at the same time', 'A muscle lengthens under tension'], a: 1, why: 'Example: hamstrings doing the glute max’s job in hip extension.' },
  { id: 'gto', c: 14, q: 'Autogenic inhibition is driven by which receptor?', o: ['Muscle spindle', 'Golgi tendon organ', 'Pacinian corpuscle', 'Baroreceptor'], a: 1, why: 'The GTO senses sustained tension and relaxes the muscle, the basis for SMR and static stretching.' },
  { id: 'spindle', c: 5, q: 'Muscle spindles mainly sense:', o: ['Changes in muscle length and its rate of change', 'Blood pressure', 'Changes in tension', 'Joint angle only'], a: 0, why: 'Spindles detect stretch and trigger the stretch reflex.' },
  { id: 'gto-sense', c: 5, q: 'Golgi tendon organs mainly sense:', o: ['Muscle length', 'Changes in muscular tension', 'Heart rate', 'Joint pressure only'], a: 1, why: 'GTOs sit at the muscle-tendon junction and sense tension.' },
  { id: 'kinetic-chain', c: 5, q: 'The human movement system (kinetic chain) is made up of the:', o: ['Nervous, skeletal and muscular systems', 'Cardiovascular and respiratory systems', 'Digestive and endocrine systems', 'Muscular and endocrine systems'], a: 0, why: 'Nervous, skeletal and muscular systems working together.' },
  { id: 'plane-curl', c: 7, q: 'A biceps curl happens mainly in which plane of motion?', o: ['Frontal', 'Sagittal', 'Transverse', 'Oblique'], a: 1, why: 'Flexion and extension happen in the sagittal plane.' },
  { id: 'plane-raise', c: 7, q: 'A side lateral raise happens mainly in which plane of motion?', o: ['Sagittal', 'Transverse', 'Frontal', 'Coronal-transverse'], a: 2, why: 'Abduction and adduction happen in the frontal plane.' },
  { id: 'plane-rotation', c: 7, q: 'Trunk rotation happens mainly in which plane of motion?', o: ['Transverse', 'Frontal', 'Sagittal', 'None'], a: 0, why: 'Rotation happens in the transverse plane.' },
  { id: 'eccentric', c: 7, q: 'An eccentric muscle action is when the muscle:', o: ['Shortens under tension', 'Stays the same length', 'Lengthens under tension to decelerate', 'Relaxes completely'], a: 2, why: 'Eccentric = lengthening under tension, like lowering into a squat.' },
  { id: 'isometric', c: 7, q: 'An isometric muscle action is when:', o: ['The muscle shortens', 'The muscle lengthens', 'Force is produced with no visible change in muscle length', 'The joint moves through full range'], a: 2, why: 'Isometric actions stabilize, like holding a plank.' },
  { id: 'fat-kcal', c: 9, q: 'How many calories are in 1 gram of fat?', o: ['4', '7', '9', '12'], a: 2, why: 'Fat has 9 kcal/g; protein and carbs have 4; alcohol has 7.' },
  { id: 'protein-kcal', c: 9, q: 'How many calories are in 1 gram of protein?', o: ['4', '7', '9', '2'], a: 0, why: 'Protein and carbohydrate both have 4 kcal/g.' },
  { id: 'alcohol-kcal', c: 9, q: 'How many calories are in 1 gram of alcohol?', o: ['4', '7', '9', '0'], a: 1, why: 'Alcohol has 7 kcal/g.' },
  { id: 'hrmax', c: 15, q: 'The traditional estimate of maximal heart rate is:', o: ['200 − age', '220 − age', '208 − age', '180 − age'], a: 1, why: 'HRmax ≈ 220 − age (NASM also cites Tanaka: 208 − 0.7 × age).' },
  { id: 'atp-pc', c: 8, q: 'Which energy system mainly fuels all-out efforts of about 10 seconds or less?', o: ['Oxidative (aerobic)', 'Glycolysis', 'ATP-PC (phosphagen)', 'Beta-oxidation'], a: 2, why: 'The ATP-PC system supplies immediate energy for very short, intense efforts.' },
  { id: 'static-hold', c: 14, q: 'NASM’s general recommendation for holding a static stretch is:', o: ['5 seconds', '10 seconds', '30 seconds', '3 minutes'], a: 2, why: 'Hold static stretches for about 30 seconds.' },
  { id: 'flex-active', c: 14, q: 'Active flexibility combines SMR with which type of stretching?', o: ['Static', 'Active-isolated', 'Dynamic', 'Ballistic'], a: 1, why: 'Corrective = SMR + static; active = SMR + active-isolated; functional = SMR + dynamic.' },
  { id: 'flex-functional', c: 14, q: 'Functional flexibility combines SMR with which type of stretching?', o: ['Static', 'Active-isolated', 'Dynamic', 'PNF only'], a: 2, why: 'Functional flexibility uses SMR plus dynamic stretching.' },
  { id: 'parq', c: 11, q: 'The PAR-Q is mainly used to:', o: ['Measure body fat', 'Screen for health risks before starting exercise', 'Test cardiorespiratory fitness', 'Assess posture'], a: 1, why: 'It identifies people who may need medical clearance before exercising.' },
  { id: 'bmi', c: 11, q: 'Body mass index (BMI) is calculated as:', o: ['Height ÷ weight', 'Weight (kg) ÷ height (m)²', 'Waist ÷ hip', 'Weight (lb) × height (in)'], a: 1, why: 'BMI = weight in kilograms divided by height in meters squared.' },
  { id: 'davies', c: 12, q: 'The Davies test assesses:', o: ['Lower-body power', 'Upper-extremity agility and stabilization', 'Aerobic capacity', 'Hamstring flexibility'], a: 1, why: 'The client alternates touching hands while in a push-up position.' },
  { id: 'shark', c: 12, q: 'The shark skill test assesses:', o: ['Upper-body endurance', 'Lower-extremity agility and neuromuscular control', 'Grip strength', 'Core endurance'], a: 1, why: 'Single-leg hops around a grid, testing agility and control.' },
  { id: 'drawing-in', c: 16, q: 'The drawing-in maneuver mainly activates:', o: ['Rectus abdominis', 'Transverse abdominis', 'Latissimus dorsi', 'Erector spinae'], a: 1, why: 'Pulling the navel in toward the spine recruits the local stabilizers, mainly the transverse abdominis.' },
  { id: 'local-stab', c: 16, q: 'Which muscle is part of the local stabilization system?', o: ['Latissimus dorsi', 'Rectus abdominis', 'Transverse abdominis', 'Hamstrings'], a: 2, why: 'Local stabilizers include the transverse abdominis, multifidus, internal oblique, diaphragm and pelvic floor.' },
  { id: 'stage1', c: 15, q: 'Stage 1 cardiorespiratory training is performed in which heart-rate zone?', o: ['Zone 1', 'Zone 2', 'Zone 3', 'Zone 4'], a: 0, why: 'Stage 1 builds an aerobic base in zone 1 (about 65–75% of HRmax).' },
  { id: 'type1', c: 5, q: 'Type I muscle fibers are:', o: ['Fast-twitch and quick to fatigue', 'Slow-twitch and fatigue resistant', 'Only found in the arms', 'Larger than type II fibers'], a: 1, why: 'Type I fibers are slow-twitch, smaller and built for endurance.' },
  { id: 'said', c: 20, q: 'The SAID principle stands for:', o: ['Strength And Intensity Development', 'Specific Adaptation to Imposed Demands', 'Speed, Agility, Intensity, Duration', 'Stabilization And Integrated Design'], a: 1, why: 'The body adapts specifically to the demands you place on it.' },
  { id: 'gas', c: 20, q: 'The stages of the General Adaptation Syndrome are:', o: ['Alarm reaction, resistance development, exhaustion', 'Warm-up, workout, cool-down', 'Stabilization, strength, power', 'Concentric, isometric, eccentric'], a: 0, why: 'Alarm reaction → resistance development → exhaustion.' },
  { id: 'pushup-test', c: 12, q: 'The push-up test mainly measures:', o: ['Upper-body muscular endurance', 'Maximal strength', 'Lower-body power', 'Flexibility'], a: 0, why: 'Clients do as many push-ups as possible in 60 seconds.' },
  // Chapter 1 · The Modern State of Health and Fitness
  { id: 'c1-death', c: 1, q: 'What is the leading cause of death in the United States?', o: ['Cancer', 'Heart disease', 'Accidents', 'Diabetes'], a: 1, why: 'Heart (cardiovascular) disease is the leading cause of death.' },
  { id: 'c1-decond', c: 1, q: 'NASM describes a deconditioned client as someone with:', o: ['A body fat percentage over 30%', 'Muscle imbalances, decreased flexibility and a lack of core and joint stability', 'No gym experience', 'A resting heart rate over 100'], a: 1, why: 'Deconditioned = muscle imbalances, poor flexibility and poor core and joint stability.' },
  { id: 'c1-guideline', c: 1, q: 'The physical activity guidelines recommend adults get at least how much moderate aerobic activity a week?', o: ['60 minutes', '90 minutes', '150 minutes', '300 minutes of vigorous only'], a: 2, why: '150 minutes of moderate (or 75 of vigorous) aerobic activity, plus 2 days of strength training.' },
  // Chapter 2 · The Personal Training Profession
  { id: 'c2-scope', c: 2, q: 'Which is within a personal trainer’s scope of practice?', o: ['Diagnosing a knee injury', 'Prescribing a meal plan for a medical condition', 'Designing exercise programs for apparently healthy clients', 'Recommending medication'], a: 2, why: 'Diagnosing, prescribing diets for conditions and medication are outside scope: refer out.' },
  { id: 'c2-ceu', c: 2, q: 'How many CEUs does NASM require to recertify every 2 years?', o: ['1.0', '1.5', '2.0', '4.0'], a: 2, why: '2.0 CEUs (20 contact hours), including a current CPR/AED certification.' },
  { id: 'c2-cpr', c: 2, q: 'To sit for and keep the NASM CPT, a trainer must hold a current:', o: ['Nutrition certificate', 'CPR/AED certification', 'Massage license', 'College degree in kinesiology'], a: 1, why: 'A current CPR/AED certification is required.' },
  // Chapter 3 · Psychology of Exercise
  { id: 'c3-efficacy', c: 3, q: 'Self-efficacy is best described as:', o: ['How much a client enjoys exercise', 'A person’s belief in their ability to succeed at a task', 'Support from family and friends', 'Fear of injury'], a: 1, why: 'Self-efficacy is confidence in your own ability to do the behavior.' },
  { id: 'c3-barrier', c: 3, q: 'The most commonly reported barrier to exercise is:', o: ['Cost', 'Lack of time', 'Weather', 'Injury'], a: 1, why: 'Lack of time is the most cited barrier.' },
  { id: 'c3-intrinsic', c: 3, q: 'Intrinsic motivation means exercising because:', o: ['A trainer tells you to', 'You enjoy the activity itself', 'You want a reward', 'You want to avoid guilt'], a: 1, why: 'Intrinsic = for its own sake; extrinsic = for outside rewards or pressure.' },
  // Chapter 4 · Behavioral Coaching
  { id: 'c4-contemplation', c: 4, q: 'A client who intends to start exercising in the next 6 months is in which stage of change?', o: ['Precontemplation', 'Contemplation', 'Preparation', 'Action'], a: 1, why: 'Contemplation: thinking about it within 6 months. Preparation: within the next 30 days.' },
  { id: 'c4-action', c: 4, q: 'Someone who has exercised regularly for less than 6 months is in which stage of change?', o: ['Preparation', 'Action', 'Maintenance', 'Termination'], a: 1, why: 'Action is under 6 months of the new behavior; maintenance is 6 months or more.' },
  { id: 'c4-smart', c: 4, q: 'In a SMART goal, the “T” stands for:', o: ['Tough', 'Trackable', 'Time-bound', 'Targeted'], a: 2, why: 'Specific, Measurable, Attainable, Realistic, Time-bound.' },
  { id: 'c4-oars', c: 4, q: 'Motivational interviewing’s OARS skills are Open-ended questions, Affirmations, Reflective listening and:', o: ['Scheduling', 'Summarizing', 'Selling', 'Stretching'], a: 1, why: 'OARS = Open questions, Affirmations, Reflections, Summaries.' },
  // Chapter 5 · The Nervous, Skeletal, and Muscular Systems
  { id: 'c5-neuron', c: 5, q: 'The functional unit of the nervous system is the:', o: ['Sarcomere', 'Neuron', 'Motor unit', 'Synapse'], a: 1, why: 'The neuron is the nervous system’s functional unit; the sarcomere is the muscle’s.' },
  { id: 'c5-motorunit', c: 5, q: 'A motor unit is:', o: ['One muscle and its tendon', 'A motor neuron and all the muscle fibers it innervates', 'A group of synergist muscles', 'Two bones and a joint'], a: 1, why: 'One motor neuron plus every fiber it controls.' },
  { id: 'c5-efferent', c: 5, q: 'Neurons that carry signals from the brain and spinal cord to the muscles are:', o: ['Sensory (afferent)', 'Motor (efferent)', 'Interneurons', 'Mechanoreceptors'], a: 1, why: 'Efferent = exits the CNS to the muscles; afferent = arrives at the CNS.' },
  { id: 'c5-sarcomere', c: 5, q: 'The functional unit of muscle, where actin and myosin slide past each other, is the:', o: ['Sarcomere', 'Fascicle', 'Tendon', 'Neuron'], a: 0, why: 'Sliding filament theory: actin and myosin overlap inside the sarcomere.' },
  // Chapter 6 · The Cardiorespiratory, Endocrine, and Digestive Systems
  { id: 'c6-lv', c: 6, q: 'Which chamber of the heart pumps oxygenated blood out to the body?', o: ['Right atrium', 'Right ventricle', 'Left atrium', 'Left ventricle'], a: 3, why: 'The left ventricle pumps oxygen-rich blood through the aorta to the body.' },
  { id: 'c6-co', c: 6, q: 'Cardiac output equals:', o: ['Heart rate × stroke volume', 'Stroke volume ÷ heart rate', 'Systolic − diastolic pressure', 'Heart rate × blood pressure'], a: 0, why: 'Q = HR × SV, the blood the heart pumps each minute.' },
  { id: 'c6-sv', c: 6, q: 'Stroke volume is:', o: ['Beats per minute', 'The blood pumped out with each contraction', 'Blood pressure during contraction', 'Breaths per minute'], a: 1, why: 'The amount of blood ejected from the heart per beat.' },
  { id: 'c6-insulin', c: 6, q: 'Which hormone lowers blood glucose?', o: ['Glucagon', 'Cortisol', 'Insulin', 'Epinephrine'], a: 2, why: 'Insulin moves glucose into cells; glucagon raises blood glucose.' },
  // Chapter 7 · Human Movement Science
  { id: 'c7-sagittal', c: 7, q: 'The sagittal plane divides the body into:', o: ['Front and back halves', 'Left and right halves', 'Top and bottom halves', 'Inner and outer halves'], a: 1, why: 'Sagittal = left/right; frontal = front/back; transverse = top/bottom.' },
  { id: 'c7-lt', c: 7, q: 'The length-tension relationship describes:', o: ['A muscle’s resting length and the tension it can produce at that length', 'How fast a tendon stretches', 'The force a bone can absorb', 'The heart’s filling pressure'], a: 0, why: 'At optimal resting length, actin and myosin overlap best and produce the most force.' },
  // Chapter 8 · Exercise Metabolism and Bioenergetics
  { id: 'c8-fat', c: 8, q: 'The main fuel during long, low-intensity exercise is:', o: ['Creatine phosphate', 'Fat', 'Protein', 'Lactate'], a: 1, why: 'The oxidative system burns mostly fat at low intensities.' },
  { id: 'c8-epoc', c: 8, q: 'EPOC stands for:', o: ['Energy per oxygen consumed', 'Excess post-exercise oxygen consumption', 'Exercise power output capacity', 'Elevated pulse over cooldown'], a: 1, why: 'The extra oxygen (and calories) used after exercise to recover.' },
  { id: 'c8-glyco', c: 8, q: 'The glycolytic system mainly fuels high-intensity efforts lasting about:', o: ['0–10 seconds', '30 seconds to 2 minutes', '10–20 minutes', 'Over an hour'], a: 1, why: 'ATP-PC covers ~10 s; glycolysis takes over up to ~2 min; then the oxidative system.' },
  // Chapter 9 · Nutrition
  { id: 'c9-carb', c: 9, q: 'How many calories are in 1 gram of carbohydrate?', o: ['4', '7', '9', '2'], a: 0, why: 'Carbohydrate and protein: 4 kcal/g. Fat: 9. Alcohol: 7.' },
  { id: 'c9-rda', c: 9, q: 'The RDA for protein for healthy adults is:', o: ['0.4 g/kg', '0.8 g/kg', '2.5 g/kg', '4 g/kg'], a: 1, why: '0.8 g per kg of body weight a day; active people often need more.' },
  { id: 'c9-eaa', c: 9, q: 'How many essential amino acids are there?', o: ['5', '9', '12', '20'], a: 1, why: '9 essential amino acids must come from food; there are 20 in total.' },
  // Chapter 10 · Supplementation
  { id: 'c10-creatine', c: 10, q: 'Which supplement has strong evidence for improving strength and power?', o: ['Creatine monohydrate', 'Raspberry ketones', 'Chromium picolinate', 'Garcinia cambogia'], a: 0, why: 'Creatine is one of the most researched and effective ergogenic aids.' },
  { id: 'c10-dshea', c: 10, q: 'In the U.S., dietary supplements are regulated under:', o: ['DSHEA (1994)', 'HIPAA', 'The Clean Air Act', 'OSHA'], a: 0, why: 'The Dietary Supplement Health and Education Act; supplements aren’t approved before sale like drugs.' },
  { id: 'c10-caffeine', c: 10, q: 'The caffeine dose usually shown to boost performance is about:', o: ['0.5 mg/kg', '3–6 mg/kg', '15–20 mg/kg', '50 mg/kg'], a: 1, why: 'Roughly 3–6 mg per kg of body weight.' },
  // Chapter 11 · Health, Wellness, and Fitness Assessments
  { id: 'c11-systolic', c: 11, q: 'In a blood pressure of 120/80, the 120 is the:', o: ['Diastolic pressure', 'Systolic pressure', 'Resting heart rate', 'Mean arterial pressure'], a: 1, why: 'Systolic (top) is the pressure as the heart contracts; diastolic (bottom) is at rest.' },
  { id: 'c11-durnin', c: 11, q: 'The Durnin-Womersley skinfold formula uses which four sites?', o: ['Chest, abdomen, thigh, calf', 'Biceps, triceps, subscapular, iliac crest', 'Triceps, chest, thigh, calf', 'Abdomen, hip, waist, neck'], a: 1, why: 'NASM uses biceps, triceps, subscapular and iliac crest.' },
  // Chapter 13 · Integrated Training and the OPT Model
  { id: 'c13-levels', c: 13, q: 'The three levels of the OPT model are:', o: ['Beginner, intermediate, advanced', 'Stabilization, Strength, Power', 'Endurance, Hypertrophy, Power', 'Mobility, Stability, Strength'], a: 1, why: 'Stabilization (Phase 1), Strength (Phases 2–4), Power (Phase 5).' },
  // Chapter 14 · Flexibility Training Concepts
  { id: 'c14-corrective', c: 14, q: 'Corrective flexibility combines SMR with:', o: ['Static stretching', 'Dynamic stretching', 'Ballistic stretching', 'Plyometrics'], a: 0, why: 'Corrective = SMR + static; active = SMR + active-isolated; functional = SMR + dynamic.' },
  // Chapter 15 · Cardiorespiratory Training Concepts
  { id: 'c15-stage2', c: 15, q: 'Stage 2 cardiorespiratory training alternates between which zones?', o: ['Zone 1 only', 'Zones 1 and 2', 'Zones 2 and 3', 'Zones 1, 2 and 3'], a: 1, why: 'Stage 2 intervals go between zones 1 and 2; Stage 3 uses zones 1, 2 and 3.' },
  { id: 'c15-talk', c: 15, q: 'In zone 1, a client should be able to:', o: ['Speak only a few words', 'Hold a conversation comfortably', 'Not speak at all', 'Sprint all-out'], a: 1, why: 'The talk test: zone 1 is conversational.' },
  // Chapter 16 · Core Training Concepts
  { id: 'c16-global', c: 16, q: 'Which is a global (movement) muscle of the core?', o: ['Transverse abdominis', 'Multifidus', 'Rectus abdominis', 'Pelvic floor'], a: 2, why: 'Global muscles like the rectus abdominis and external obliques move the trunk.' },
  { id: 'c16-brace', c: 16, q: 'Bracing is:', o: ['Pulling the navel toward the spine', 'Co-contracting the global abdominal and low-back muscles', 'Holding your breath to lift', 'Stretching the hip flexors'], a: 1, why: 'Bracing co-contracts the global muscles; drawing-in targets the local stabilizers.' },
  // Chapter 17 · Balance Training Concepts
  { id: 'c17-strength', c: 17, q: 'Which is a balance-strength exercise?', o: ['Single-leg balance', 'Single-leg squat', 'Single-leg box hop-up', 'Lateral bound'], a: 1, why: 'Stabilization: single-leg balance. Strength: single-leg squat. Power: hop-ups with stabilization.' },
  { id: 'c17-stab', c: 17, q: 'Balance-stabilization exercises involve:', o: ['Little joint motion, holding a stable position', 'Explosive jumping', 'Heavy loads', 'Rapid changes of direction'], a: 0, why: 'They improve reflexive joint stabilization with little joint motion.' },
  // Chapter 18 · Plyometric (Reactive) Training Concepts
  { id: 'c18-phases', c: 18, q: 'The three phases of a plyometric movement are:', o: ['Eccentric, amortization, concentric', 'Warm-up, jump, land', 'Flexion, extension, rotation', 'Load, hold, release'], a: 0, why: 'Loading (eccentric), the amortization transition, then unloading (concentric).' },
  { id: 'c18-amort', c: 18, q: 'The amortization phase is:', o: ['The landing', 'The transition between the eccentric and concentric phases', 'The takeoff', 'The rest between reps'], a: 1, why: 'A shorter amortization phase means a more powerful movement.' },
  // Chapter 19 · Speed, Agility, and Quickness
  { id: 'c19-speed', c: 19, q: 'Running speed is the product of:', o: ['Stride rate and stride length', 'Strength and flexibility', 'Height and weight', 'Heart rate and stroke volume'], a: 0, why: 'Speed = stride rate × stride length.' },
  { id: 'c19-agility', c: 19, q: 'Agility is the ability to:', o: ['Lift a heavy load once', 'Accelerate, decelerate, stabilize and change direction quickly with good posture', 'Run long distances', 'Hold a stretch'], a: 1, why: 'That’s NASM’s definition of agility.' },
  // Chapter 20 · Resistance Training Concepts
  { id: 'c20-vertical', c: 20, q: 'Vertical loading means:', o: ['Doing every set of one exercise before moving on', 'Moving through exercises for different body parts in sequence, then repeating', 'Only doing standing exercises', 'Adding weight every set'], a: 1, why: 'Vertical loading cycles through body parts (circuit-style); horizontal loading finishes all sets of one exercise first.' },
  { id: 'c20-hypertrophy', c: 20, q: 'Muscular hypertrophy is:', o: ['An increase in muscle fiber size (cross-sectional area)', 'An increase in the number of neurons', 'A decrease in body fat', 'Improved flexibility'], a: 0, why: 'Hypertrophy is the enlargement of muscle fibers.' },
  // Chapter 21 · The Optimum Performance Training Model
  { id: 'c21-undulating', c: 21, q: 'Periodization that changes volume and intensity daily or weekly is called:', o: ['Linear', 'Undulating (nonlinear)', 'Block', 'Random'], a: 1, why: 'Undulating periodization varies the acute variables often.' },
  // Chapter 22 · Exercise Modalities
  { id: 'c22-freeweights', c: 22, q: 'An advantage of free weights over machines is:', o: ['Less coordination needed', 'Greater stabilization demands', 'They can’t cause injury', 'A fixed path of motion'], a: 1, why: 'Free weights make you stabilize the load in every plane.' },
  { id: 'c22-kb', c: 22, q: 'A kettlebell swing is mainly a:', o: ['Squat', 'Hip hinge', 'Shoulder press', 'Lunge'], a: 1, why: 'The swing is driven by hip extension from a hinge.' },
  // Chapter 23 · Chronic Health Conditions and Special Populations
  { id: 'c23-htn', c: 23, q: 'For a client with hypertension, you should avoid:', o: ['Walking', 'Heavy isometric holds and the Valsalva maneuver', 'Light circuit training', 'Stretching'], a: 1, why: 'Breath-holding and heavy isometrics spike blood pressure.' },
  { id: 'c23-osteo', c: 23, q: 'Clients with osteoporosis benefit most from:', o: ['Swimming only', 'Weight-bearing and resistance exercise', 'Bed rest', 'High-impact plyometrics right away'], a: 1, why: 'Loading the bones (safely) helps maintain bone density.' },
  { id: 'c23-pregnancy', c: 23, q: 'After the first trimester of pregnancy, clients should avoid exercises:', o: ['Standing up', 'Lying flat on their back (supine)', 'On a bike', 'In water'], a: 1, why: 'Supine positions can compress the vena cava later in pregnancy.' },
  { id: 'c23-youth', c: 23, q: 'Resistance training for youth is:', o: ['Unsafe at any age', 'Safe and effective with proper supervision and technique', 'Only for teenagers over 16', 'Bad for growth plates'], a: 1, why: 'Supervised youth resistance training is safe and beneficial.' },
];

// Small seeded random generator (FNV-1a hash into xorshift).
function seeded(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return (h >>> 0) / 4294967296;
  };
}

// The encounters for one IT shift: one random time in each equal slice of the shift,
// kept at least 15 minutes from either end.
export function encountersFor(itQuest) {
  const rand = seeded('ambush-' + itQuest.date);
  const margin = 15 * 60000;
  const slice = (itQuest.end - itQuest.start - 2 * margin) / AMBUSHES_PER_SHIFT;
  return Array.from({ length: AMBUSHES_PER_SHIFT }, (_, i) => ({
    id: `ambush-${itQuest.date}-${i}`,
    date: itQuest.date,
    at: Math.round(itQuest.start + margin + slice * (i + rand())),
  }));
}

export const questionsFor = chapters => QUESTIONS.filter(q => chapters.includes(q.c));

// Pick a question from the chapters you've finished, preferring ones you haven't answered correctly yet.
export function questionFor(encounterId, ambushes, chapters) {
  const unlocked = questionsFor(chapters);
  const all = unlocked.length ? unlocked : QUESTIONS;
  const solved = new Set(ambushes.filter(a => a.correct).map(a => a.questionId));
  const pool = all.filter(q => !solved.has(q.id));
  const list = pool.length ? pool : all;
  const rand = seeded(encounterId);
  const question = list[Math.floor(rand() * list.length)];
  const order = question.o.map((_, i) => i).sort(() => rand() - 0.5);
  return { question, order };
}

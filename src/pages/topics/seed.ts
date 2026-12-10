import type { MinistryTopic } from '../../store'

/*
 * Starter ministry topics: key passages (with a line on what each says) and
 * background notes laid out in the same light markup as Notes. They're a
 * starting point to edit, add to or delete. Loaded only the first time the
 * Topics page opens.
 *
 * Notes present the main positions fairly, naming who holds them, without
 * deciding between them.
 */

type Seed = [id: string, name: string, category: string, summary: string, passages: Array<[ref: string, note: string]>, notes: string]

const DOCTRINE = 'Doctrine'
const CHURCH = 'Church & ministry'
const LIVING = 'Christian living'
const PASTORAL = 'Pastoral care'
const APOLOGETICS = 'Apologetics'

const SEED: Seed[] = [
  [
    'eschatology',
    'Eschatology',
    DOCTRINE,
    "The last things: Christ's return, resurrection, judgement and the new creation.",
    [
      ['Matthew 24:36–44', 'No one knows the day or hour; stay ready.'],
      ['Acts 1:9–11', 'Jesus will come back in the same way he went.'],
      ['1 Thessalonians 4:13–18', 'The Lord comes down, the dead in Christ rise, and we meet him; comfort one another.'],
      ['2 Thessalonians 2:1–12', 'The man of lawlessness is revealed before the day of the Lord.'],
      ['1 Corinthians 15:50–58', 'In a moment the dead are raised imperishable; death is swallowed up in victory.'],
      ['Daniel 7:13–14', 'One like a son of man receives an everlasting kingdom.'],
      ['Daniel 9:24–27', "The seventy 'sevens': a key text in dispensational timelines."],
      ['Revelation 20:1–10', 'Satan bound, the saints reign a thousand years, the first resurrection.'],
      ['Revelation 21:1–5', 'A new heaven and new earth; God dwells with his people.'],
      ['2 Peter 3:8–13', 'The Lord is patient; the day of the Lord will come like a thief.'],
      ['Titus 2:11–14', 'Waiting for our blessed hope, the appearing of our great God and Saviour.'],
    ],
    `# What Christians agree on
- Jesus will return personally and visibly.
- The dead will be raised and everyone will face judgement.
- God will end evil and make all things new.
# Views of the millennium (Revelation 20)
- **Premillennialism**: Christ returns before a literal thousand-year reign on earth.
  - **Historic premillennialism**: the church goes through the tribulation, then Christ returns and reigns (e.g. George Ladd).
  - **Dispensational premillennialism**: Israel and the church are kept distinct; usually a pre-tribulation rapture, a seven-year tribulation, then the millennium (e.g. the Scofield Bible, Charles Ryrie).
- **Amillennialism**: the thousand years stands for this present age. Christ reigns now from heaven and Satan is bound so the gospel goes to the nations; one return, one resurrection, one judgement (Augustine; many Reformed, Lutheran and Anglican churches).
- **Postmillennialism**: the gospel will gradually bring a long age of flourishing before Christ returns (Jonathan Edwards, many Puritans).
# Timing of the rapture (mostly a premillennial question)
- **Pre-tribulation**: the church is caught up before the tribulation.
- **Mid-tribulation** or **pre-wrath**: partway through, before God's wrath is poured out.
- **Post-tribulation**: the church is gathered at Christ's one return, after the tribulation.
# Ways of reading Revelation
- **Preterist**: mostly fulfilled in the first century (e.g. the fall of Jerusalem in AD 70); partial preterists still expect Christ's return.
- **Historicist**: a map of church history from the apostles to the end.
- **Futurist**: chapters 4–22 are mostly still to come.
- **Idealist**: timeless pictures of the battle between God and evil.
- Many read it eclectically, drawing on several of these.
# Pastoral notes
- The hope of Christ's return is given for comfort (1 Thess 4:18), holiness (1 John 3:2–3) and readiness, not fear or date-setting.
- Hold millennial views with humility: faithful Christians have differed throughout history.`,
  ],
  [
    'trinity',
    'The Trinity',
    DOCTRINE,
    'One God in three persons: Father, Son and Holy Spirit.',
    [
      ['Deuteronomy 6:4', 'The Lord our God, the Lord is one.'],
      ['Matthew 3:16–17', 'The Son is baptised, the Spirit descends, the Father speaks.'],
      ['Matthew 28:19', 'Baptise in the name (singular) of the Father, Son and Holy Spirit.'],
      ['John 1:1–3, 14', 'The Word was with God and was God, and became flesh.'],
      ['John 14:16–17, 26', 'The Father sends another Helper, the Spirit, in the Son’s name.'],
      ['2 Corinthians 13:14', 'The grace of Christ, the love of God, the fellowship of the Spirit.'],
      ['Ephesians 1:3–14', 'Chosen by the Father, redeemed by the Son, sealed by the Spirit.'],
      ['1 Peter 1:2', 'The Father’s foreknowledge, the Spirit’s sanctifying, obedience to Jesus Christ.'],
    ],
    `# The core claims
- There is one God.
- The Father is God, the Son is God and the Holy Spirit is God.
- The Father, Son and Spirit are distinct persons, not three modes or three parts.
# Historic statements
- **Nicene Creed** (325, expanded 381): the Son is "of one being (homoousios) with the Father"; the Spirit is "the Lord, the giver of life… worshipped and glorified".
- **Athanasian Creed**: "we worship one God in Trinity, and Trinity in unity, neither confusing the persons nor dividing the substance."
# Errors the church rejected
- **Modalism** (Sabellianism): one person wearing three masks or acting in three modes.
- **Arianism**: the Son is the first and highest created being (Jehovah's Witnesses hold a similar view today).
- **Tritheism**: three separate gods.
- **Partialism**: each person is a third of God.
# Illustrations and their limits
- Water as ice, liquid and steam leans to modalism; a three-leaf clover leans to partialism. It is better to stay with what Scripture says and admit mystery.
# Why it matters
- God is love from all eternity, within himself (John 17:24).
- Salvation is Trinitarian: the Father sends, the Son redeems, the Spirit applies (Eph 1).
- We pray to the Father, through the Son, by the Spirit (Eph 2:18).`,
  ],
  [
    'person-of-christ',
    'Jesus: fully God and fully man',
    DOCTRINE,
    'The person of Christ: one person with a divine and a human nature.',
    [
      ['John 1:1–18', 'The Word who was God became flesh and dwelt among us.'],
      ['Philippians 2:5–11', 'In the form of God, he emptied himself, taking the form of a servant.'],
      ['Colossians 1:15–20', 'The image of the invisible God; all things created through him.'],
      ['Colossians 2:9', 'The whole fullness of deity dwells in him bodily.'],
      ['Hebrews 1:1–4', 'The radiance of God’s glory and the exact imprint of his nature.'],
      ['Hebrews 2:14–18; 4:15', 'Made like us in every way, tempted as we are, yet without sin.'],
      ['Mark 2:1–12', 'Who can forgive sins but God alone?'],
      ['John 8:58', 'Before Abraham was, I am.'],
      ['John 20:28', 'Thomas: "My Lord and my God!"'],
      ['Luke 2:52', 'Jesus grew in wisdom and stature.'],
      ['Titus 2:13', 'Our great God and Saviour Jesus Christ.'],
    ],
    `# Chalcedon (AD 451)
- One person in two natures, divine and human, "without confusion, without change, without division, without separation".
# Errors the church rejected
- **Arianism**: the Son is a created being (Nicaea, 325).
- **Apollinarianism**: Jesus had a divine mind in place of a human one (Constantinople, 381).
- **Nestorianism**: two persons joined together (Ephesus, 431).
- **Eutychianism** (monophysitism): the natures blended into one (Chalcedon, 451).
- **Docetism**: Jesus only seemed to be human (1 John 4:2–3).
# Philippians 2:7, "he emptied himself"
- **Classic reading**: he emptied himself by taking on a servant's nature, not by giving up being God.
- **Kenotic theories**: he set aside the use of some divine attributes (e.g. knowing everything) while on earth; debated.
# Why it matters
- Only God can save, and only a man can stand in our place (Anselm; Heb 2:17).
- He sympathises with our weakness because he shared it (Heb 4:15).`,
  ],
  [
    'holy-spirit',
    'The Holy Spirit & spiritual gifts',
    DOCTRINE,
    "The Spirit's person and work, and the debate over the miraculous gifts.",
    [
      ['John 14:15–17, 26', 'Another Helper, the Spirit of truth, with you forever.'],
      ['John 16:7–15', 'The Spirit convicts the world and guides into all truth.'],
      ['Acts 2:1–21', 'Pentecost: the Spirit poured out, as Joel promised.'],
      ['Romans 8:9–17', 'The Spirit dwells in us, leads us and cries "Abba, Father".'],
      ['1 Corinthians 12:4–11', 'Different gifts, the same Spirit, given for the common good.'],
      ['1 Corinthians 13:8–13', 'Prophecy and tongues will pass away "when the perfect comes"; love never ends.'],
      ['1 Corinthians 14:1–5, 26–33', 'Pursue love, desire prophecy, and do everything in order.'],
      ['Romans 12:3–8', 'Gifts that differ according to the grace given.'],
      ['Ephesians 4:7–16', 'Apostles, prophets, evangelists, shepherds and teachers equip the saints.'],
      ['Galatians 5:22–25', 'The fruit of the Spirit; keep in step with the Spirit.'],
      ['1 Peter 4:10–11', 'Use whatever gift you have received to serve others.'],
    ],
    `# The Spirit's work
- Gives new birth (John 3), lives in believers (Rom 8:9), seals them (Eph 1:13), makes them holy (Gal 5), empowers witness (Acts 1:8), and gives gifts (1 Cor 12).
# Views on the miraculous gifts
- **Cessationism**: tongues, prophecy and healing confirmed the apostles and laid the church's foundation, and ceased with them (B. B. Warfield; many Reformed).
- **Continuationism**: all the gifts continue today, tested by Scripture (Wayne Grudem, Sam Storms; charismatic churches).
- **Pentecostal**: baptism in the Spirit is a distinct experience after conversion, often shown by speaking in tongues.
- **Open but cautious**: the gifts may continue, but claims should be weighed carefully (D. A. Carson, "Showing the Spirit").
# Passages at the centre of the debate
- 1 Corinthians 13:8–12: is "the perfect" Christ's return or the finished New Testament?
- Ephesians 2:20: apostles and prophets as the church's foundation.
# Pastoral notes
- Gifts are for building others up; love is "a still more excellent way" (1 Cor 12:31–13:13).
- Fruit (character) is a surer sign of the Spirit than gifts (Matt 7:21–23).`,
  ],
  [
    'scripture',
    'Scripture',
    DOCTRINE,
    'The Bible as God’s word: inspiration, authority, sufficiency and canon.',
    [
      ['2 Timothy 3:14–17', 'All Scripture is breathed out by God and useful for every good work.'],
      ['2 Peter 1:19–21', 'People spoke from God, carried along by the Holy Spirit.'],
      ['Psalm 19:7–11', 'The law of the Lord is perfect, reviving the soul.'],
      ['Psalm 119:105', 'Your word is a lamp to my feet and a light to my path.'],
      ['Isaiah 55:10–11', 'My word will not return to me empty.'],
      ['Hebrews 4:12', 'The word of God is living and active.'],
      ['Matthew 5:17–18', 'Not the smallest letter will pass from the Law until all is accomplished.'],
      ['John 10:35', 'Scripture cannot be broken.'],
      ['Luke 24:25–27, 44–47', 'Jesus shows how all the Scriptures speak of him.'],
    ],
    `# Key terms
- **Inspiration**: God breathed out Scripture through human authors.
- **Inerrancy**: Scripture is without error in all that it affirms (Chicago Statement, 1978).
- **Infallibility**: Scripture will not fail in its purpose; some use the word to mean trustworthy in faith and practice only.
- **Sufficiency**: Scripture gives everything we need for salvation and godly living.
- **Clarity** (perspicuity): its central message can be understood by ordinary readers.
- **Canon**: the 66 books Protestants recognise; Catholic and Orthodox Bibles also include the deuterocanonical books (Apocrypha).
# Views of authority
- **Sola Scriptura** (Protestant): Scripture is the final authority; creeds and tradition sit under it.
- **Roman Catholic**: Scripture and Sacred Tradition, interpreted by the Magisterium.
- **Eastern Orthodox**: Scripture within Holy Tradition and the councils.
# Pastoral notes
- Teach people to read for themselves: context, genre, and the whole story pointing to Christ (Luke 24:27).`,
  ],
  [
    'creation',
    'Creation',
    DOCTRINE,
    'God as Creator, humanity in his image, and views on the days of Genesis 1.',
    [
      ['Genesis 1:1–2:3', 'God creates by his word, calls it very good, and rests.'],
      ['Genesis 2:4–25', 'The man formed from dust, the garden, and the first marriage.'],
      ['Psalm 104', "God's ongoing care for everything he has made."],
      ['Psalm 19:1–6', 'The heavens declare the glory of God.'],
      ['Job 38–41', 'Where were you when I laid the foundation of the earth?'],
      ['John 1:1–3', 'All things were made through the Word.'],
      ['Colossians 1:15–20', 'All things created through him and for him, and held together in him.'],
      ['Romans 1:18–20', 'His power and divine nature are seen in what has been made.'],
      ['Hebrews 11:3', 'The universe was created by the word of God.'],
    ],
    `# Shared convictions
- God created everything out of nothing (ex nihilo).
- Creation is good, ordered and dependent on him.
- Humans uniquely bear God's image (Gen 1:26–28).
# Views on the days of Genesis 1
- **Young-earth creationism**: six 24-hour days, around 6,000–10,000 years ago (Answers in Genesis; Creation Ministries International, founded in Australia).
- **Old-earth / day-age**: each day is a long age (Hugh Ross, Reasons to Believe).
- **Gap view**: a long gap between Genesis 1:1 and 1:2.
- **Framework view**: the days are a literary structure, days 1–3 forming and days 4–6 filling, not a timeline (Meredith Kline).
- **Cosmic temple**: Genesis 1 shows God taking up residence in creation as his temple (John Walton).
- **Evolutionary creation** (theistic evolution): God created through evolutionary processes (BioLogos, Francis Collins).
# Questions that often follow
- Was Adam a historical individual? Most traditions say yes (Rom 5:12–21); some evolutionary creationists see Adam as representative.
- Death before the fall: animal death only, or no death at all?
# Pastoral notes
- Separate the core truths from the debated details. People with scientific questions need room to explore without feeling their faith is on the line.`,
  ],
  [
    'sin-and-the-fall',
    'Sin & the Fall',
    DOCTRINE,
    "What went wrong: humanity's rebellion and its effects.",
    [
      ['Genesis 3:1–19', 'The temptation, the fall, the curse, and the first promise (3:15).'],
      ['Romans 3:9–20, 23', 'None is righteous; all have sinned and fall short.'],
      ['Romans 5:12–21', 'Sin and death through one man; grace and life through one man.'],
      ['Psalm 51:1–12', 'Brought forth in iniquity; create in me a clean heart.'],
      ['Jeremiah 17:9', 'The heart is deceitful above all things.'],
      ['Ephesians 2:1–5', 'Dead in trespasses, made alive with Christ.'],
      ['James 1:13–15', 'Desire conceives and gives birth to sin.'],
      ['1 John 1:8–10', 'If we confess our sins, he is faithful to forgive.'],
    ],
    `# Pictures of sin in Scripture
- Missing the mark, rebellion, transgression, debt, defilement, slavery, spiritual death.
# Views on original sin
- **Augustinian / Reformed**: all humanity shares Adam's guilt and inherits a corrupted nature.
- **Federal headship**: Adam acted as our representative, as Christ does for his people (Rom 5).
- **Arminian / Wesleyan**: we inherit a corrupted nature, with prevenient grace enabling a response to God.
- **Eastern Orthodox** ("ancestral sin"): we inherit mortality and a bent towards sin, not Adam's guilt.
- **Pelagianism** (condemned at Carthage, 418): no inherited corruption; people can choose to live without sin.
# Total depravity, rightly understood
- Not that people are as bad as they could be, but that sin touches every part of us, so we cannot save ourselves.
# Pastoral notes
- Speak of sin honestly and with hope: the diagnosis serves the cure (Rom 5:20).`,
  ],
  [
    'atonement',
    'The atonement',
    DOCTRINE,
    "What Christ's death achieved, and how the church has explained it.",
    [
      ['Isaiah 53:4–12', 'Pierced for our transgressions; by his wounds we are healed.'],
      ['Mark 10:45', 'The Son of Man came to give his life as a ransom for many.'],
      ['Romans 3:23–26', 'Put forward as a propitiation by his blood, to show God’s righteousness.'],
      ['2 Corinthians 5:21', 'He made him who knew no sin to be sin for us.'],
      ['Galatians 3:13', 'Christ redeemed us by becoming a curse for us.'],
      ['Colossians 2:13–15', 'The record of debt cancelled; the powers disarmed.'],
      ['Hebrews 2:14–15', 'Through death he destroyed the one who has the power of death.'],
      ['Hebrews 9:11–14, 22', 'Christ entered once for all by his own blood.'],
      ['1 Peter 2:21–25', 'He bore our sins in his body on the tree; also our example.'],
      ['1 John 2:1–2', 'The propitiation for our sins, and for the whole world.'],
    ],
    `# Main explanations (many hold several together)
- **Penal substitution**: Christ bore the penalty for sin in our place, satisfying God's justice (the Reformers; John Stott, "The Cross of Christ").
- **Christus Victor**: Christ defeated sin, death and the devil (early church; Gustaf Aulén).
- **Ransom**: Christ's life given to free captives (early church).
- **Satisfaction**: Christ's death restores the honour due to God (Anselm, "Why God Became Man").
- **Moral influence**: the cross displays God's love and moves us to repent (Abelard).
- **Governmental**: the cross upholds God's moral government as he forgives (Grotius).
- **Recapitulation**: Christ lives the human story faithfully as the new Adam (Irenaeus).
# For whom did Christ die?
- **Particular / definite atonement**: Christ died to save the elect, and certainly saves them.
- **General / unlimited atonement**: Christ died for all; it is applied to those who believe.
- **Amyraldian / hypothetical universalism**: in between: sufficient for all, effective for the elect.
# Pastoral notes
- The cross is both the measure of God's love (Rom 5:8) and the ground of assurance (Rom 8:1, 32–34).`,
  ],
  [
    'salvation',
    'Salvation & justification',
    DOCTRINE,
    'How a person is made right with God, and the views that differ.',
    [
      ['Ephesians 2:8–10', 'Saved by grace through faith, not by works; created for good works.'],
      ['Romans 3:21–26', 'The righteousness of God through faith in Jesus Christ for all who believe.'],
      ['Romans 4:1–8', 'Abraham believed God and it was counted to him as righteousness.'],
      ['Romans 5:1–11', 'Justified by faith, we have peace with God.'],
      ['Galatians 2:16', 'Justified by faith in Christ, not by works of the law.'],
      ['Philippians 3:7–9', 'Not a righteousness of my own, but the righteousness from God by faith.'],
      ['Titus 3:4–7', 'Saved by his mercy, through the washing of regeneration and renewal.'],
      ['John 3:16–18', 'Whoever believes in him has eternal life.'],
      ['James 2:14–26', 'Faith without works is dead.'],
      ['2 Corinthians 5:17–21', 'A new creation, reconciled to God.'],
    ],
    `# Key terms
- **Justification**: God declares the sinner righteous because of Christ (a legal verdict).
- **Regeneration**: new birth by the Spirit (John 3:3–8).
- **Sanctification**: growing in holiness, lifelong.
- **Adoption**: brought into God's family (Gal 4:4–7).
- **Glorification**: made perfect at Christ's return (Rom 8:30).
# Views
- **Protestant (Reformation)**: justified by faith alone (sola fide), Christ's righteousness counted (imputed) to the believer; good works are the fruit, not the ground.
- **Roman Catholic**: justification is a process in which grace is infused, chiefly through the sacraments, with faith and works cooperating (Council of Trent).
- **Eastern Orthodox**: salvation as theosis: union with God and transformation into his likeness.
- **New Perspective on Paul** (E. P. Sanders, N. T. Wright, J. D. G. Dunn): "works of the law" are the badges of Jewish identity, and justification is God declaring who belongs to his covenant people. Debated among evangelicals.
# Paul and James
- Paul: works cannot earn a right standing with God (Rom 4).
- James: genuine faith shows itself in works (Jas 2).
- They answer different questions: how we are made right, and what saving faith looks like.`,
  ],
  [
    'election',
    'Election & predestination',
    DOCTRINE,
    "God's choosing and human response: Calvinist, Arminian and other views.",
    [
      ['Ephesians 1:3–14', 'Chosen in him before the foundation of the world.'],
      ['Romans 8:28–30', 'Foreknew, predestined, called, justified, glorified.'],
      ['Romans 9:6–24', 'It depends not on human will or effort, but on God who has mercy.'],
      ['John 6:37–44', 'All the Father gives me will come; no one can come unless drawn.'],
      ['Acts 13:48', 'As many as were appointed to eternal life believed.'],
      ['1 Timothy 2:3–6', 'God desires all people to be saved.'],
      ['2 Peter 3:9', 'Not wishing that any should perish, but that all should reach repentance.'],
      ['Philippians 2:12–13', 'Work out your salvation, for it is God who works in you.'],
      ['Matthew 23:37', 'How often I would have gathered your children, and you were not willing.'],
    ],
    `# Views
- **Calvinist / Reformed**: God unconditionally chooses some for salvation and his grace is effective. Often summarised as TULIP: Total depravity, Unconditional election, Limited (particular) atonement, Irresistible (effectual) grace, Perseverance of the saints.
- **Arminian / Wesleyan**: election rests on God's foreknowledge of faith, or is corporate (in Christ); prevenient grace enables everyone to respond, and grace can be resisted.
- **Lutheran**: election to salvation is unconditional, but there is no election to damnation; those who are lost reject grace.
- **Molinism**: God's "middle knowledge" of what free creatures would choose lets him sovereignly order a world where people respond freely (William Lane Craig).
- **Corporate election**: God chooses a people in Christ, and individuals join that people by faith.
# Common ground
- Salvation is by grace, not merit.
- People are truly responsible to repent and believe.
- The gospel should be offered freely to everyone.
# Pastoral notes
- Election is given to bring assurance, humility and praise (Eph 1:4–6), not anxiety or pride.
- Spurgeon, asked to reconcile divine sovereignty and human responsibility: "I never reconcile friends."`,
  ],
  [
    'resurrection',
    'The resurrection',
    DOCTRINE,
    "Jesus' bodily resurrection, our future resurrection, and the time between.",
    [
      ['1 Corinthians 15:1–8', 'Of first importance: died, buried, raised, appeared.'],
      ['1 Corinthians 15:12–22', 'If Christ is not raised, our faith is futile.'],
      ['1 Corinthians 15:35–49', 'Sown perishable, raised imperishable; a spiritual body.'],
      ['Luke 24:36–43', 'Touch me and see; he eats broiled fish.'],
      ['John 20:1–18', 'The empty tomb; Mary meets the risen Jesus.'],
      ['John 11:25–26', 'I am the resurrection and the life.'],
      ['Romans 6:4–11', 'Raised with him to walk in newness of life.'],
      ['Philippians 3:20–21', 'He will transform our lowly bodies to be like his glorious body.'],
      ['Daniel 12:2', 'Those who sleep in the dust will awake.'],
    ],
    `# Why it matters
- It shows Jesus to be the Son of God and Lord (Rom 1:4).
- It secures our justification (Rom 4:25) and guarantees our own resurrection (1 Cor 15:20).
- It affirms the goodness of the body and of creation.
# Between death and resurrection (the intermediate state)
- **With Christ, consciously** (most Christians): "away from the body and at home with the Lord" (2 Cor 5:8; Phil 1:23).
- **Soul sleep**: the dead are unconscious until the resurrection (Seventh-day Adventists, Christadelphians).
- **Purgatory** (Roman Catholic): a final purification before heaven.
# The historical case (Gary Habermas, "minimal facts")
- Jesus died by crucifixion; his disciples sincerely believed he appeared to them; Paul and James (his sceptical brother) were converted; the tomb was empty.
- Alternative explanations (stolen body, swoon, hallucination, wrong tomb) each fail to account for all of these.
- Further reading: N. T. Wright, "The Resurrection of the Son of God".`,
  ],
  [
    'heaven-hell-judgement',
    'Heaven, hell & judgement',
    DOCTRINE,
    'The final judgement, the new creation, and views on hell.',
    [
      ['Matthew 25:31–46', 'The sheep and the goats: eternal punishment and eternal life.'],
      ['Revelation 20:11–15', 'The great white throne; the dead judged by what they had done.'],
      ['Revelation 21:1–8; 22:1–5', 'No more tears; the river of life; they will see his face.'],
      ['John 14:1–3', 'I go to prepare a place for you.'],
      ['Luke 16:19–31', 'The rich man and Lazarus.'],
      ['2 Thessalonians 1:5–10', 'Eternal destruction, away from the presence of the Lord.'],
      ['Romans 2:5–11', 'God will repay each one according to his works.'],
      ['Matthew 10:28', 'Fear him who can destroy both soul and body in hell.'],
      ['2 Corinthians 5:10', 'We must all appear before the judgement seat of Christ.'],
    ],
    `# Views on hell
- **Eternal conscious punishment**: the traditional view of most of the church (Augustine, Aquinas, the Reformers).
- **Conditional immortality / annihilationism**: those who reject God are finally destroyed rather than suffering forever (Edward Fudge, "The Fire That Consumes"; John Stott held it tentatively).
- **Christian universalism**: all will in the end be reconciled to God (Origen; today e.g. Robin Parry). Rejected by most traditions.
# Heaven and the new creation
- The Christian hope is not mainly "going to heaven when we die" but resurrection life in a renewed creation where heaven and earth are joined (Rev 21; N. T. Wright, "Surprised by Hope").
# Judgement of believers
- Believers will not be condemned (Rom 8:1) but their works will be assessed and rewarded (1 Cor 3:10–15).
# Pastoral notes
- Speak of judgement with tears, not glee (Ezek 33:11; Rom 9:1–3).
- For grieving families: the Judge of all the earth will do what is right (Gen 18:25).`,
  ],
  [
    'israel-and-the-church',
    'Israel & the church',
    DOCTRINE,
    "How God's promises to Israel relate to the church.",
    [
      ['Genesis 12:1–3', 'In you all the families of the earth shall be blessed.'],
      ['Jeremiah 31:31–34', 'The new covenant: the law written on the heart.'],
      ['Romans 9:1–5', 'To my kinsmen belong the adoption, the covenants and the promises.'],
      ['Romans 11:1–36', 'God has not rejected his people; "all Israel will be saved".'],
      ['Galatians 3:7–9, 26–29', 'Those of faith are sons of Abraham and heirs of the promise.'],
      ['Ephesians 2:11–22', 'The dividing wall broken down; one new humanity.'],
      ['1 Peter 2:9–10', 'A chosen race, a royal priesthood, a holy nation.'],
      ['Acts 15:12–18', "James quotes Amos: God rebuilds David's fallen tent for the nations."],
    ],
    `# Views
- **Dispensationalism**: Israel and the church are distinct; God's promises to national Israel, including the land, will be fulfilled literally, often in a future millennium.
- **Progressive dispensationalism**: more continuity: Christ already reigns as David's heir, with a future for ethnic Israel still to come.
- **Covenant theology**: one people of God under one covenant of grace; the church is Israel renewed and expanded.
- **Progressive covenantalism** (new covenant theology): the covenants unfold to their fulfilment in Christ, and the church is the new covenant people (Gentry and Wellum, "Kingdom through Covenant").
- **Replacement theology** (supersessionism): the church replaces Israel. Often critiqued, especially where it has fed antisemitism.
# Romans 11:26, "all Israel will be saved"
- A future large-scale turning of Jewish people to Christ; or
- the full number of believing Jews through history; or
- the whole people of God, Jew and Gentile together.
# Pastoral notes
- Conversations about the modern State of Israel need care to separate theology, politics and people.`,
  ],
  [
    'baptism',
    'Baptism',
    CHURCH,
    'Who should be baptised, what it means, and how.',
    [
      ['Matthew 28:18–20', 'Make disciples of all nations, baptising them.'],
      ['Acts 2:37–41', 'Repent and be baptised; about three thousand were added.'],
      ['Acts 8:35–38', 'The Ethiopian: "What prevents me from being baptised?"'],
      ['Acts 16:14–15, 30–34', 'Lydia and the jailer are baptised with their households.'],
      ['Romans 6:1–4', 'Buried with him by baptism into death, raised to walk in new life.'],
      ['Colossians 2:11–12', 'A circumcision made without hands; buried with him in baptism.'],
      ['Galatians 3:26–29', 'Baptised into Christ, you have put on Christ.'],
      ['1 Peter 3:21', 'Baptism saves you, as an appeal to God for a good conscience.'],
    ],
    `# Who should be baptised
- **Believer's baptism** (credobaptism): those who profess faith (Baptists, Pentecostals, many independent churches). Every clear New Testament example follows faith.
- **Infant baptism** (paedobaptism): believers and their children (Anglicans, Presbyterians, Lutherans, Catholics, Orthodox). Argues from covenant continuity with circumcision (Col 2:11–12) and from household baptisms.
# What baptism does
- **Sacramental**: God gives new birth through baptism (Catholic and Orthodox; Lutheran in its own way).
- **Covenant sign and seal**: a sign of God's promise, sealed to those who believe (Reformed).
- **Ordinance and testimony**: an act of obedience that shows faith already present (Baptist and many evangelicals).
# Mode
- Immersion, pouring or sprinkling. The Greek baptizō usually means to dip or immerse; the Didache (c. AD 100) allows pouring when there isn't enough water.
# Pastoral notes
- Many churches welcome members from both practices: know your church's position and teach it graciously.
- Re-baptism is sensitive: ask what the person understood and believed at the time.`,
  ],
  [
    'lords-supper',
    "The Lord's Supper",
    CHURCH,
    'Communion: what it means and how Christ is present.',
    [
      ['Luke 22:14–20', 'Do this in remembrance of me; the new covenant in my blood.'],
      ['Matthew 26:26–29', 'This is my body; I will drink it new in my Father’s kingdom.'],
      ['1 Corinthians 10:16–17', 'The cup and the bread: a participation in Christ; one body.'],
      ['1 Corinthians 11:17–34', 'Proclaim the Lord’s death until he comes; examine yourselves.'],
      ['John 6:48–58', 'I am the bread of life; whoever feeds on my flesh has eternal life.'],
      ['Acts 2:42', 'Devoted to the apostles’ teaching, fellowship, the breaking of bread and prayer.'],
    ],
    `# Views of Christ's presence
- **Transubstantiation** (Roman Catholic): the substance of the bread and wine becomes Christ's body and blood, while the appearance remains.
- **Sacramental union** (Lutheran): Christ's body and blood are truly present "in, with and under" the bread and wine.
- **Spiritual presence** (Reformed, following Calvin): Christ is truly present by the Spirit, and believers feed on him by faith.
- **Memorial** (Zwingli; many Baptists): a remembrance and proclamation of Christ's death.
# Practical questions
- Who may take it: **open** (all believers), **close** (those of like faith), or **closed** (members only).
- How often: weekly, monthly or quarterly.
- Wine or grape juice; one cup or individual cups.
# Pastoral notes
- "Examine yourselves" (1 Cor 11:28) calls for repentance and faith and for treating the body (the church) rightly, not for being good enough.
- It looks back (his death), up (communion with him), around (one body) and forward ("until he comes").`,
  ],
  [
    'church-leadership',
    'Church leadership',
    CHURCH,
    'Elders, deacons, models of church government, and women in ministry.',
    [
      ['1 Timothy 3:1–13', 'Qualifications for overseers and deacons.'],
      ['Titus 1:5–9', 'Appoint elders in every town; above reproach, able to teach.'],
      ['Acts 6:1–7', 'Seven chosen to serve, so the apostles can devote themselves to prayer and the word.'],
      ['Acts 14:23', 'Elders appointed in every church, with prayer and fasting.'],
      ['Acts 15:1–29', 'The Jerusalem council: apostles and elders decide together.'],
      ['1 Peter 5:1–5', 'Shepherd the flock willingly, not domineering, as examples.'],
      ['Hebrews 13:7, 17', 'Leaders who keep watch over your souls.'],
      ['Matthew 20:25–28', 'Not lording it over others: whoever would be great must serve.'],
      ['1 Timothy 2:11–15', 'A key text in the debate over women teaching and leading.'],
      ['Romans 16:1–7', 'Phoebe the deacon (or servant), Prisca, and Junia "well known to the apostles".'],
    ],
    `# Models of church government
- **Episcopal**: bishops oversee clergy and churches (Anglican, Catholic, Orthodox, Methodist).
- **Presbyterian**: elders govern locally (session) and in wider courts (presbytery, assembly).
- **Congregational**: the local congregation is the final earthly authority under Christ (Baptists, many independent churches), often elder-led.
# Elders and deacons
- In the New Testament, elder, overseer and pastor (presbyteros, episkopos, poimēn) generally describe one office: teaching and shepherding.
- Deacons meet practical needs (Acts 6 is often taken as the pattern).
# Women in ministry (views)
- **Complementarian**: men and women are equal in worth; the office of elder or senior pastor is for qualified men, and women serve in many other ministries (1 Tim 2:11–15; 1 Cor 14:34–35).
- **Egalitarian**: every office is open to women and men according to gifting (Gal 3:28; Rom 16; Acts 2:17–18).
# Pastoral notes
- Leaders are shepherds and servants; build in accountability and watch for burnout.`,
  ],
  [
    'worship',
    'Worship',
    CHURCH,
    'Whole-life worship and the gathered church.',
    [
      ['John 4:21–24', 'True worshippers worship the Father in spirit and truth.'],
      ['Romans 12:1', 'Offer your bodies as living sacrifices: your spiritual worship.'],
      ['Psalm 95:1–7', 'Come, let us sing; let us kneel before the Lord our Maker.'],
      ['Psalm 150', 'Let everything that has breath praise the Lord.'],
      ['Isaiah 6:1–8', 'Holy, holy, holy; "Here am I. Send me."'],
      ['Colossians 3:16', 'Psalms, hymns and spiritual songs, teaching one another.'],
      ['Ephesians 5:18–20', 'Addressing one another in song, giving thanks always.'],
      ['Hebrews 12:28–29', 'Acceptable worship, with reverence and awe.'],
      ['1 Corinthians 14:26–40', 'Let all things be done for building up, decently and in order.'],
      ['Revelation 4–5', 'Worthy is the Lamb who was slain.'],
    ],
    `# What worship is
- All of life offered to God (Rom 12:1), and the church gathered to meet God together (Heb 10:24–25).
# Principles for gathered worship
- **Regulative principle** (Reformed): only what Scripture commands or clearly implies; some hold to singing psalms only.
- **Normative principle** (Lutheran, Anglican, most evangelicals): anything Scripture does not forbid, ordered by wisdom.
# Styles
- Liturgical, traditional hymns, contemporary, charismatic, or blended.
# Pastoral notes
- Songs teach theology: choose words that are true, Christ-centred and singable.
- We sing to one another as well as to God (Col 3:16).`,
  ],
  [
    'evangelism',
    'Evangelism & mission',
    CHURCH,
    'Sharing the gospel, and questions about those who have not heard.',
    [
      ['Matthew 28:18–20', 'Go and make disciples of all nations.'],
      ['Acts 1:8', 'You will be my witnesses to the ends of the earth.'],
      ['Romans 10:9–17', 'How will they hear without someone preaching?'],
      ['1 Peter 3:15–16', 'Be prepared to give a reason for your hope, with gentleness and respect.'],
      ['2 Corinthians 5:11–21', 'Ambassadors for Christ with the ministry of reconciliation.'],
      ['Colossians 4:2–6', 'Let your speech be gracious, seasoned with salt.'],
      ['Acts 17:16–34', 'Paul in Athens: the unknown god.'],
      ['1 Corinthians 9:19–23', 'All things to all people, that by all means I might save some.'],
      ['John 4:1–42', 'Jesus and the Samaritan woman at the well.'],
      ['John 14:6; Acts 4:12', 'No one comes to the Father except through me; no other name.'],
    ],
    `# Gospel outlines
- **Two Ways to Live** (Matthias Media, Sydney): God's rule, our rebellion, God's judgement, Jesus' death, Jesus' resurrection, two ways to live.
- **The Bridge** illustration; the **Romans Road** (3:23; 6:23; 5:8; 10:9).
- **The big story**: creation, fall, redemption, new creation.
# Approaches
- Preaching, personal conversation, hospitality, apologetics, and practical love as part of the witness.
- Life and words together: "always be prepared" assumes people will ask (1 Pet 3:15).
# What about those who never hear? (views)
- **Exclusivism**: conscious faith in Christ is necessary (John 14:6; Rom 10:14).
- **Inclusivism**: some may be saved through Christ without knowing of him (Clark Pinnock; C. S. Lewis hinted at it).
- **Pluralism**: many paths lead to God (rejected by evangelicals).
# Resources
- Rico Tice, "Honest Evangelism"; Sam Chan, "Evangelism in a Skeptical World".`,
  ],
  [
    'discipleship',
    'Discipleship',
    CHURCH,
    'Helping people follow Jesus and grow to maturity.',
    [
      ['Matthew 28:19–20', 'Teaching them to observe all that I have commanded.'],
      ['Luke 9:23–25', 'Deny yourself, take up your cross daily, and follow me.'],
      ['John 15:1–11', 'Abide in me and you will bear much fruit.'],
      ['Acts 2:42–47', "The apostles' teaching, fellowship, breaking of bread and prayer."],
      ['2 Timothy 2:1–2', 'Entrust what you have heard to faithful people who will teach others.'],
      ['Colossians 1:28–29', 'Present everyone mature in Christ.'],
      ['Hebrews 5:11–6:1', 'Move on from milk to solid food.'],
      ['1 Timothy 4:7–8', 'Train yourself for godliness.'],
    ],
    `# Models
- **One-to-one Bible reading** (David Helm, "One-to-One Bible Reading").
- **Small groups**, **mentoring**, and **courses** (e.g. Christianity Explained, Christianity Explored, Alpha).
- **"The Trellis and the Vine"** (Colin Marshall and Tony Payne): invest in people (the vine) more than structures (the trellis).
# Spiritual disciplines
- Bible reading, prayer, fasting, solitude, worship, service, giving, fellowship and confession.
# Marks of maturity
- Love (1 Cor 13), Christlike character (Gal 5:22–23), sound doctrine (Eph 4:14) and service.`,
  ],
  [
    'church-unity',
    'Church unity & conflict',
    CHURCH,
    'Keeping unity, handling disagreement, and church discipline.',
    [
      ['John 17:20–23', 'That they may all be one, so the world may believe.'],
      ['Ephesians 4:1–6', 'Eager to maintain the unity of the Spirit in the bond of peace.'],
      ['Philippians 2:1–11', 'Count others more significant than yourselves; the mind of Christ.'],
      ['Romans 14:1–15:7', 'Do not quarrel over opinions; welcome one another.'],
      ['1 Corinthians 1:10–17', '"I follow Paul", "I follow Apollos": no divisions among you.'],
      ['Matthew 18:15–20', 'If your brother sins, go to him; then one or two others; then the church.'],
      ['Galatians 6:1–2', 'Restore gently; bear one another’s burdens.'],
      ['1 Corinthians 5:1–13', 'Church discipline for unrepentant sin.'],
      ['2 Corinthians 2:5–11', 'Forgive and comfort the one disciplined, so he is not overwhelmed.'],
      ['James 4:1–3', 'What causes quarrels? Your passions at war within you.'],
    ],
    `# Theological triage (Albert Mohler)
- **First-order**: essential to the gospel (the Trinity, the deity of Christ, justification by faith, the resurrection).
- **Second-order**: usually divide churches but not the gospel (baptism, church government, women in ministry).
- **Third-order**: believers can differ within one church (millennial views, worship style).
# Church discipline
- Matthew 18's steps: privately, then with one or two, then the church. The aim is restoration (2 Cor 2:5–11).
# Peacemaking (Ken Sande, "The Peacemaker")
- Glorify God; take the log out of your own eye; gently restore; go and be reconciled.
# Pastoral notes
- "In essentials unity, in non-essentials liberty, in all things charity."`,
  ],
  [
    'prayer',
    'Prayer',
    LIVING,
    'How and why we pray, and the hard questions about prayer.',
    [
      ['Matthew 6:5–15', 'Pray in secret; the Lord’s Prayer.'],
      ['Luke 11:5–13', 'Ask, seek, knock; the friend at midnight.'],
      ['Luke 18:1–8', 'Always pray and do not lose heart.'],
      ['Philippians 4:6–7', 'In everything, by prayer with thanksgiving; the peace of God.'],
      ['1 Thessalonians 5:16–18', 'Pray without ceasing; give thanks in all circumstances.'],
      ['Romans 8:26–27', 'The Spirit helps us in our weakness and intercedes for us.'],
      ['James 5:13–18', 'The prayer of a righteous person has great power.'],
      ['1 John 5:14–15', 'If we ask anything according to his will, he hears us.'],
      ['Psalm 62:8', 'Pour out your heart before him.'],
      ['Mark 14:32–36', 'Gethsemane: not what I will, but what you will.'],
    ],
    `# Shapes of prayer
- **ACTS**: Adoration, Confession, Thanksgiving, Supplication.
- **The Lord's Prayer as a pattern**: God's name, kingdom and will first; then daily bread, forgiveness and protection.
- **Praying the Psalms**: lament, praise, trust and confession.
- **Practices**: set times, prayer lists, praying Scripture, fasting, silence.
# Hard questions
- **Why pray if God is sovereign?** God ordains the means as well as the ends, and prayer is one of his means (Jas 4:2).
- **Unanswered prayer**: "no", "wait", or "my grace is sufficient" (2 Cor 12:7–10). Jesus himself asked for the cup to pass.
- **Praying for healing**: views range from "it is always God's will to heal now" (some Word of Faith teaching) to "God heals as he wills, and fully at the resurrection".
# Resources
- Tim Keller, "Prayer"; Paul Miller, "A Praying Life"; D. A. Carson, "Praying with Paul".`,
  ],
  [
    'holiness',
    'Holiness & sanctification',
    LIVING,
    'Growing in holiness, fighting sin, and views on how change happens.',
    [
      ['1 Thessalonians 4:3–8', 'This is the will of God, your sanctification.'],
      ['Romans 6:11–14', 'Consider yourselves dead to sin and alive to God.'],
      ['Romans 12:1–2', 'Be transformed by the renewal of your mind.'],
      ['Galatians 5:16–25', 'Walk by the Spirit; the fruit of the Spirit.'],
      ['Philippians 2:12–13', 'Work out your salvation, for God works in you.'],
      ['2 Corinthians 3:18', 'Transformed from one degree of glory to another.'],
      ['Colossians 3:1–17', 'Put to death what is earthly; put on the new self.'],
      ['Hebrews 12:1–14', 'Run with endurance; strive for holiness.'],
      ['1 Peter 1:13–16', 'Be holy, for I am holy.'],
      ['1 Corinthians 10:13', 'No temptation beyond what is common; God provides the way of escape.'],
    ],
    `# Views on how we grow
- **Reformed**: lifelong, progressive growth by grace through ordinary means (the word, prayer, the sacraments, fellowship), with sin remaining until glory.
- **Wesleyan / Holiness**: "entire sanctification" is possible in this life as a second work of grace: perfect love, not sinlessness.
- **Keswick / Higher Life**: a crisis of surrender opens a "victorious life" lived by faith.
- **Pentecostal**: empowerment through baptism in the Spirit.
# Fighting temptation
- Flee (2 Tim 2:22), answer with Scripture (Matt 4:1–11), confess to one another (Jas 5:16), and build in accountability.
# Resources
- J. C. Ryle, "Holiness"; Jerry Bridges, "The Pursuit of Holiness"; Kevin DeYoung, "The Hole in Our Holiness".`,
  ],
  [
    'forgiveness',
    'Forgiveness',
    LIVING,
    "Receiving God's forgiveness and forgiving others.",
    [
      ['Matthew 6:12, 14–15', 'Forgive us our debts, as we also have forgiven our debtors.'],
      ['Matthew 18:21–35', 'Seventy-seven times; the unforgiving servant.'],
      ['Luke 17:3–4', 'If he repents, forgive him.'],
      ['Mark 11:25', 'When you stand praying, forgive, if you have anything against anyone.'],
      ['Ephesians 4:31–32', 'Forgive one another, as God in Christ forgave you.'],
      ['Colossians 3:12–13', 'Bear with one another and forgive.'],
      ['Romans 12:17–21', 'Never avenge yourselves; overcome evil with good.'],
      ['Psalm 32:1–5', 'Blessed is the one whose sin is covered.'],
      ['Genesis 50:15–21', 'Joseph: you meant evil against me, but God meant it for good.'],
      ['Luke 23:34', 'Father, forgive them, for they know not what they do.'],
    ],
    `# Distinctions that help
- **Forgiveness** releases the debt and the right to get even; **reconciliation** restores the relationship and needs repentance and rebuilt trust.
- Forgiving is not excusing, forgetting, or removing consequences (including legal ones).
- It can be a decision and also a process that takes time.
# Views on conditions
- **Conditional** (Luke 17:3): we keep a readiness to forgive, and forgiveness is granted fully when the offender repents.
- **Unconditional** (Mark 11:25): we forgive from the heart whether or not they repent, even where reconciliation isn't possible.
# Pastoral notes
- With abuse, safety comes first: forgiveness never requires someone to stay in danger or stay silent. Report abuse to the authorities.
- For people who can't forgive themselves: rest in God's verdict (Rom 8:1; 1 John 3:19–20).`,
  ],
  [
    'marriage',
    'Marriage',
    LIVING,
    'God’s design for marriage, views on roles, and divorce and remarriage.',
    [
      ['Genesis 2:18–25', 'It is not good for the man to be alone; the two become one flesh.'],
      ['Matthew 19:3–9', 'What God has joined together, let no one separate.'],
      ['Ephesians 5:21–33', 'Submit to one another; husbands love as Christ loved the church.'],
      ['Colossians 3:18–19', 'Wives and husbands; do not be harsh.'],
      ['1 Peter 3:1–7', 'Husbands, live with your wives in an understanding way.'],
      ['1 Corinthians 7:1–16', 'Marital duties; singleness and marriage are both gifts.'],
      ['Hebrews 13:4', 'Let marriage be held in honour among all.'],
      ['Proverbs 5:15–19', 'Rejoice in the wife of your youth.'],
      ['Song of Songs 8:6–7', 'Love is strong as death; many waters cannot quench it.'],
    ],
    `# Purposes of marriage
- Companionship (Gen 2:18), one-flesh union, children and family (Gen 1:28), and a picture of Christ and the church (Eph 5:32).
# Views on roles
- **Complementarian**: equal in worth with different roles; the husband leads in self-giving love and the wife responds to that leadership.
- **Egalitarian**: mutual submission with no roles assigned by gender.
# Divorce and remarriage (views)
- **No divorce, or no remarriage**: marriage binds until death.
- **Divorce allowed for adultery and desertion, with freedom to remarry** (Matt 19:9; 1 Cor 7:15): the common Protestant view (Westminster Confession 24.6).
- **Wider grounds**: some include abuse and serious neglect as breaking the marriage covenant (David Instone-Brewer).
# Pastoral notes
- With domestic abuse, put safety first and refer to professionals and authorities; Scripture never asks a spouse to stay in danger.
- Singleness is honoured, not second best (1 Cor 7:7–8, 32–35).`,
  ],
  [
    'parenting',
    'Parenting & family',
    LIVING,
    'Raising children in the faith, discipline and family life.',
    [
      ['Deuteronomy 6:4–9', 'Teach them when you sit, walk, lie down and rise.'],
      ['Psalm 78:1–8', 'Tell the coming generation the glorious deeds of the Lord.'],
      ['Psalm 127:3–5', 'Children are a heritage from the Lord.'],
      ['Proverbs 22:6', 'Train up a child in the way he should go.'],
      ['Ephesians 6:1–4', 'Children obey; fathers, do not provoke but bring them up in the Lord.'],
      ['Colossians 3:20–21', 'Do not provoke your children, lest they become discouraged.'],
      ['Hebrews 12:5–11', 'The Lord disciplines the one he loves.'],
      ['2 Timothy 1:5; 3:14–15', 'Sincere faith passed down; from childhood you have known the Scriptures.'],
      ['Luke 15:11–32', 'The father runs to meet the son who comes home.'],
    ],
    `# Themes
- Faith is passed on through everyday life, not only formal teaching (Deut 6).
- Discipline that is loving, consistent and aimed at the heart.
- Grace for parents: children make their own choices, and Proverbs are wise patterns, not guarantees.
# Debated questions
- **Physical discipline**: some read Proverbs 13:24 as approving smacking; others read "the rod" as a picture of discipline generally. Know the local law and child-safety standards.
- **Schooling**: home, Christian or public schooling as each family's calling.
- **Children and faith**: when to baptise, take communion, or treat a child's profession of faith as their own.
# Pastoral notes
- For parents of prodigals: the father in Luke 15 kept watching the road.`,
  ],
  [
    'generosity',
    'Generosity & giving',
    LIVING,
    'Money, giving, tithing and contentment.',
    [
      ['2 Corinthians 8:1–9', 'The grace of giving; he became poor so you might become rich.'],
      ['2 Corinthians 9:6–15', 'God loves a cheerful giver.'],
      ['Malachi 3:8–12', 'Bring the full tithe into the storehouse.'],
      ['Matthew 6:1–4, 19–21', 'Give in secret; store up treasure in heaven.'],
      ['Luke 21:1–4', 'The widow’s two small coins.'],
      ['1 Timothy 6:6–10, 17–19', 'The love of money is a root of all kinds of evil; be rich in good works.'],
      ['Acts 4:32–35', 'No needy person among them.'],
      ['1 Corinthians 16:1–2', 'On the first day of every week, set something aside.'],
      ['Philippians 4:11–13', 'I have learned to be content in every situation.'],
    ],
    `# Views on the tithe
- **Binding standard**: ten per cent to the local church as a baseline (Malachi 3).
- **Helpful starting point**: not commanded in the New Testament, but a good benchmark for generous giving.
- **Grace giving**: the New Testament gives principles, not a percentage: regular, proportional, sacrificial and cheerful (1 Cor 16:2; 2 Cor 8–9).
# Cautions
- **Prosperity teaching**: giving to get wealth or health. Widely rejected by evangelicals (e.g. the Lausanne Movement's Cape Town Commitment, 2010).
# Pastoral notes
- Generosity flows from the gospel (2 Cor 8:9), not guilt.
- Debt, budgeting and contentment belong in the conversation.`,
  ],
  [
    'work',
    'Work & vocation',
    LIVING,
    'Work as good, frustrated and redeemed; every calling serving God.',
    [
      ['Genesis 2:15', 'Put in the garden to work it and keep it.'],
      ['Genesis 3:17–19', 'Thorns and sweat: work under the curse.'],
      ['Colossians 3:22–24', 'Work heartily, as for the Lord.'],
      ['Ecclesiastes 2:17–26', 'Toil under the sun, and enjoyment as God’s gift.'],
      ['Proverbs 6:6–11', 'Go to the ant, you sluggard.'],
      ['2 Thessalonians 3:6–13', 'If anyone is not willing to work, let him not eat.'],
      ['Ephesians 4:28', 'Work honestly so you have something to share.'],
      ['1 Corinthians 10:31', 'Whatever you do, do all to the glory of God.'],
    ],
    `# Themes
- Work is good: given before the fall (Gen 2:15).
- Work is frustrated: thorns and sweat after the fall (Gen 3:17–19).
- Work is redeemed: done for the Lord and in service of our neighbour (Col 3:23).
# Ways of thinking about it
- **The sacred/secular divide** (to avoid): only "ministry" counts as serving God.
- **Vocation** (Luther): every lawful calling serves God by serving neighbours; the farmer and the preacher alike.
- **Cultural mandate** (Abraham Kuyper): work shapes creation and culture under God's rule.
# Resources
- Tim Keller, "Every Good Endeavor".`,
  ],
  [
    'rest-and-sabbath',
    'Rest & Sabbath',
    LIVING,
    'The Sabbath command, rest in Christ, and rhythms of rest.',
    [
      ['Genesis 2:1–3', 'God rested on the seventh day and made it holy.'],
      ['Exodus 20:8–11', 'Remember the Sabbath day, to keep it holy.'],
      ['Deuteronomy 5:12–15', 'Remember you were slaves and the Lord brought you out.'],
      ['Mark 2:23–28', 'The Sabbath was made for man; the Son of Man is Lord of the Sabbath.'],
      ['Matthew 11:28–30', 'Come to me and I will give you rest.'],
      ['Hebrews 4:1–11', 'A Sabbath rest remains for the people of God.'],
      ['Colossians 2:16–17', 'Let no one judge you about a Sabbath: a shadow of what was to come.'],
      ['Romans 14:5–6', 'One person esteems one day as better than another.'],
      ['Acts 20:7', 'On the first day of the week they gathered to break bread.'],
      ['Psalm 127:2', 'He gives to his beloved sleep.'],
    ],
    `# Views
- **Lord's Day Sabbath**: the Sabbath principle continues, moved to Sunday (Westminster Confession 21.7–8).
- **Seventh-day Sabbath**: Saturday is still binding (Seventh-day Adventists, Seventh Day Baptists).
- **Fulfilled in Christ**: the command is fulfilled in Christ's rest; a weekly rhythm of rest is wise but not commanded (many Baptists and Lutherans; Col 2:16–17).
# Practice
- Rest as trust: stopping says God, not I, holds the world together.
- Rhythms: weekly rest, daily stillness, holidays.
# For those in ministry
- Sunday is a workday for pastors: plan another day off and guard it.`,
  ],
  [
    'anxiety',
    'Anxiety & worry',
    PASTORAL,
    'Bringing worry to God, with wise care for mind and body.',
    [
      ['Matthew 6:25–34', 'Do not be anxious; look at the birds; seek first the kingdom.'],
      ['Philippians 4:4–9', 'Prayer with thanksgiving; the peace of God will guard your hearts.'],
      ['1 Peter 5:6–7', 'Cast all your anxieties on him, because he cares for you.'],
      ['Psalm 46', 'God is our refuge and strength; be still and know that I am God.'],
      ['Psalm 94:18–19', 'When the cares of my heart are many, your consolations cheer my soul.'],
      ['Isaiah 41:10', 'Fear not, for I am with you.'],
      ['John 14:27', 'My peace I give to you; let not your hearts be troubled.'],
      ['Mark 14:32–36', 'Jesus in Gethsemane, greatly distressed and troubled.'],
    ],
    `# Helpful framing
- Anxiety is part of being human; Jesus himself was "greatly distressed and troubled" (Mark 14:33).
- Scripture invites us to bring worries to God, not to pretend they aren't there.
- Anxiety disorders are real health conditions: faith and professional help work together.
# Ways to help
- **Spiritual**: prayer, lament, meditating on God's care, community.
- **Practical**: sleep, exercise, less news and screen time, slow breathing.
- **Professional**: a GP, psychologist or counsellor (e.g. CBT).
# Pastoral notes
- Avoid "just pray more" or suggesting anxiety means weak faith.
- Support in Australia: Lifeline 13 11 14; Beyond Blue 1300 22 4636. In an emergency call 000.`,
  ],
  [
    'suffering',
    'Suffering & the goodness of God',
    PASTORAL,
    'Why God allows suffering, and how to walk with those who suffer.',
    [
      ['Romans 8:18–39', 'Present sufferings, creation groaning, all things for good, nothing can separate us.'],
      ['2 Corinthians 4:7–18', 'Jars of clay; this light momentary affliction.'],
      ['2 Corinthians 12:7–10', 'My grace is sufficient; power made perfect in weakness.'],
      ['James 1:2–4', 'Count it all joy; testing produces steadfastness.'],
      ['1 Peter 4:12–19', 'Do not be surprised at the fiery trial.'],
      ['Job 1–2; 38–42', "Job's losses, his complaint, and God's answer."],
      ['Psalm 13', 'How long, O Lord?'],
      ['Lamentations 3:19–33', 'His mercies are new every morning.'],
      ['John 11:32–36', 'Jesus wept.'],
      ['Revelation 21:4', 'He will wipe away every tear.'],
    ],
    `# Why does God allow suffering? (theodicy)
- **Free will**: love needs real freedom, which can be misused (Alvin Plantinga).
- **Soul-making**: suffering can form character (John Hick; Rom 5:3–5).
- **A fallen world**: suffering entered through the fall, and creation groans (Rom 8:20–22).
- **Mystery**: God's reasons may be beyond us (Job 38–42; Deut 29:29).
- **The cross**: God does not stand far off but suffers with us and for us.
# Pastoral notes
- Be present before you explain: Job's friends did best in their first seven silent days (Job 2:13).
- Lament is faithful: around a third of the Psalms are laments.
- Avoid easy answers ("everything happens for a reason") in raw moments.
# Resources
- Tim Keller, "Walking with God through Pain and Suffering"; C. S. Lewis, "A Grief Observed".`,
  ],
  [
    'grief',
    'Grief & loss',
    PASTORAL,
    'Grieving with hope, and caring for the grieving.',
    [
      ['John 11:17–44', 'I am the resurrection and the life; Jesus wept.'],
      ['1 Thessalonians 4:13–18', 'Grieve, but not as those who have no hope.'],
      ['Psalm 23', 'Through the valley of the shadow of death, you are with me.'],
      ['Psalm 34:18', 'The Lord is near to the brokenhearted.'],
      ['Matthew 5:4', 'Blessed are those who mourn, for they shall be comforted.'],
      ['2 Samuel 12:15–23', 'David’s child dies: "I shall go to him."'],
      ['Ecclesiastes 3:1–8', 'A time to weep and a time to mourn.'],
      ['Romans 12:15', 'Weep with those who weep.'],
      ['Revelation 21:3–4', 'Death shall be no more.'],
    ],
    `# Understanding grief
- Grief is love continuing; it is not a lack of faith.
- It rarely moves in neat stages: it comes in waves, often around anniversaries.
# Caring for the grieving
- Turn up, listen, and help practically (meals, lifts, paperwork); remember the dates.
- Say the person's name; don't rush to "they're in a better place".
# Funerals
- Honour the person, tell the truth about death, and offer the hope of Christ.
# Hard situations
- **Suicide**: speak of the person with compassion; Scripture does not teach that suicide is unforgivable.
- **Miscarriage and infant loss**: many find comfort in 2 Samuel 12:23 and God's care for little ones.
- **When the person did not profess faith**: trust the Judge of all the earth (Gen 18:25) and avoid speculating.
# Support
- In Australia, GriefLine 1300 845 745; Lifeline 13 11 14.`,
  ],
  [
    'doubt',
    'Doubt & faith',
    PASTORAL,
    'Kinds of doubt and how to help people through them.',
    [
      ['Mark 9:20–24', 'I believe; help my unbelief!'],
      ['John 20:24–29', 'Thomas: put your finger here.'],
      ['Matthew 11:2–6', 'John the Baptist: are you the one who is to come?'],
      ['Matthew 28:16–17', 'They worshipped him, but some doubted.'],
      ['Jude 22', 'Have mercy on those who doubt.'],
      ['Psalm 73', 'Troubled by the prosperity of the wicked, until I went into the sanctuary.'],
      ['Habakkuk 1:1–4; 3:17–19', 'How long? Yet I will rejoice in the Lord.'],
      ['Hebrews 11:1, 6', 'Faith is the assurance of things hoped for.'],
      ['1 Peter 3:15', 'Always be prepared to give a reason for your hope.'],
    ],
    `# Kinds of doubt
- **Intellectual**: questions about evidence, science or the Bible.
- **Emotional**: God feels distant; prayers seem unanswered.
- **Experiential**: suffering, being hurt by church, hypocrisy.
# Responses
- Doubt is not the opposite of faith; unbelief (refusing to trust) is.
- Ask what lies underneath the question.
- Keep coming back to the centre: Christ crucified and risen (1 Cor 15:14–17).
# Resources
- Os Guinness, "God in the Dark"; Tim Keller, "The Reason for God"; Rebecca McLaughlin, "Confronting Christianity".`,
  ],
  [
    'reliability-of-the-bible',
    'Reliability of the Bible',
    APOLOGETICS,
    'Manuscripts, dating, archaeology and the canon.',
    [
      ['Luke 1:1–4', 'An orderly account, from those who were eyewitnesses.'],
      ['2 Peter 1:16–18', 'We were eyewitnesses of his majesty.'],
      ['1 John 1:1–3', 'What we have heard, seen and touched.'],
      ['John 20:30–31', 'Written so that you may believe.'],
      ['1 Corinthians 15:3–8', 'Appearances to more than 500, most of whom were still alive.'],
      ['Isaiah 40:8', 'The word of our God will stand forever.'],
    ],
    `# Manuscripts
- Over 5,000 Greek New Testament manuscripts survive, plus thousands in other languages: far more, and much earlier, than for any other ancient text.
- Most variants are spelling and word order; no core doctrine depends on a disputed reading.
- The Dead Sea Scrolls (found from 1947) include a complete Isaiah scroll about 1,000 years older than the previous oldest Hebrew copies, and remarkably close to them.
# Dating
- Paul's letters: about AD 48–64. Most scholars date Mark around AD 65–70 and the other Gospels by about AD 95.
- 1 Corinthians 15:3–7 preserves a creed most scholars date to within a few years of the crucifixion.
# Archaeology and history
- The Pilate Stone (Caesarea), the Pool of Bethesda (John 5), the Pool of Siloam (John 9), and the Tel Dan inscription naming the "House of David".
- Non-Christian writers who mention Jesus or early Christians: Tacitus, Josephus, Pliny the Younger.
# The canon
- New Testament books were recognised by apostolic origin, faithful teaching and wide use, not imposed by a council. Athanasius' Easter letter of 367 lists the 27 books.
# Resources
- Peter J. Williams, "Can We Trust the Gospels?"; Craig Blomberg, "The Historical Reliability of the Gospels".`,
  ],
]

/** The starter topics as records. updatedAt is 1 so any real edit, on any device, always wins. */
export const SEED_TOPICS: MinistryTopic[] = SEED.map(([id, name, category, summary, passages, notes]) => ({
  id: `mt-${id}`,
  name,
  category,
  summary,
  passages: passages.map(([ref, note], i) => ({ id: `mt-${id}-${i + 1}`, ref, note })),
  notes,
  status: null,
  lastTaught: null,
  createdAt: 1,
  updatedAt: 1,
}))

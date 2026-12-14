import type { MinistryTopic } from '../../store'

/*
 * Starter ministry topics: three key passages each (with a line on what each
 * says) and objective background notes: the common positions, who holds them,
 * and the texts each leans on, without deciding between them. They're a
 * starting point to edit, add to or delete. Loaded only when needed.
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
      ['1 Thessalonians 4:13–18', 'The Lord descends, the dead in Christ rise, and the living are caught up to meet him.'],
      ['Revelation 20:1–6', 'Satan bound, the saints reign a thousand years, the first resurrection.'],
      ['Matthew 24:36–44', 'No one knows the day or hour; the Son of Man comes at an unexpected time.'],
    ],
    `# Points held in common
- Jesus will return personally and visibly.
- The dead will be raised and all will face judgement.
- God will end evil and make all things new.
# Views of the millennium (Revelation 20)
- Premillennialism: Christ returns before a thousand-year reign on earth.
  - Historic premillennialism: the church goes through the tribulation, then Christ returns and reigns (Irenaeus; George Ladd).
  - Dispensational premillennialism: Israel and the church are kept distinct; usually a pre-tribulation rapture, a seven-year tribulation, then the millennium (Scofield Bible; Charles Ryrie; John Walvoord).
- Amillennialism: the thousand years stands for the present age; Christ reigns now from heaven and Satan is bound so the gospel goes to the nations; one return, one general resurrection, one judgement (Augustine; most Reformed, Lutheran, Anglican, Catholic and Orthodox teaching).
- Postmillennialism: the gospel will bring a long age of flourishing before Christ returns (Jonathan Edwards; many Puritans; B. B. Warfield).
# Timing of the rapture (mainly a premillennial question)
- Pre-tribulation: the church is caught up before the tribulation.
- Mid-tribulation: the church is caught up halfway through.
- Pre-wrath: the church is caught up before God's wrath falls, late in the tribulation (Robert Van Kampen).
- Post-tribulation: the church is gathered at Christ's single return, after the tribulation.
# Approaches to Revelation
- Preterist: mostly fulfilled in the first century, around the fall of Jerusalem in AD 70; partial preterists still expect Christ's return and the resurrection.
- Historicist: a sequence covering church history from the apostles to the end (many Reformers).
- Futurist: chapters 4–22 are mostly still to come.
- Idealist: timeless pictures of the conflict between God and evil.
- Eclectic: combines elements of several (G. K. Beale).
# Texts at the centre of the debate
- Daniel 9:24–27 (the seventy weeks), Matthew 24 (the Olivet Discourse), 2 Thessalonians 2:1–12 (the man of lawlessness), Revelation 20:1–10 (the thousand years).`,
  ],
  [
    'trinity',
    'The Trinity',
    DOCTRINE,
    'One God in three persons: Father, Son and Holy Spirit.',
    [
      ['Deuteronomy 6:4–5', 'The Lord our God, the Lord is one.'],
      ['Matthew 3:16–17', 'The Son is baptised, the Spirit descends, the Father speaks.'],
      ['John 1:1–3', 'The Word was with God and was God; all things were made through him.'],
    ],
    `# The core claims
- There is one God.
- The Father is God, the Son is God and the Holy Spirit is God.
- The Father, Son and Spirit are distinct persons, not three modes or three parts.
# Key terms
- Essence or substance (Greek ousia): what God is; one.
- Person (Greek hypostasis): who God is; three.
- Homoousios: "of the same being"; the Nicene term for the Son's relation to the Father.
- Perichoresis: the mutual indwelling of the three persons.
- Immanent and economic Trinity: God as he is in himself, and God as he acts in creation and salvation.
# Historic statements
- Nicene Creed (325, expanded at Constantinople in 381): the Son is "of one being with the Father"; the Spirit is "the Lord, the giver of life".
- Athanasian Creed (5th–6th century): "we worship one God in Trinity, and Trinity in unity, neither confusing the persons nor dividing the substance."
# Positions rejected by the historic creeds
- Modalism (Sabellianism): one person appearing in three modes. Held today by Oneness Pentecostals.
- Arianism: the Son is the first and highest created being. Jehovah's Witnesses hold a similar view.
- Tritheism: three separate gods.
- Partialism: each person is a third of God.
# Debated within orthodox theology
- The filioque: whether the Spirit proceeds from the Father "and the Son" (Western churches) or from the Father alone (Eastern Orthodox). A cause of the East–West split in 1054.
- Eternal subordination: some hold the Son eternally submits to the Father in role while equal in being (Wayne Grudem, Bruce Ware); others hold this conflicts with Nicene teaching that the persons share one will (Kevin Giles, Michael Bird).`,
  ],
  [
    'person-of-christ',
    'Jesus: fully God and fully man',
    DOCTRINE,
    'The person of Christ: one person with a divine and a human nature.',
    [
      ['Philippians 2:5–11', 'In the form of God, he emptied himself, taking the form of a servant.'],
      ['Colossians 1:15–20', 'The image of the invisible God; in him all the fullness of God was pleased to dwell.'],
      ['Hebrews 2:14–18', 'Made like his brothers in every respect, to make propitiation and to help those tempted.'],
    ],
    `# The Chalcedonian Definition (AD 451)
- One person in two natures, divine and human, "without confusion, without change, without division, without separation".
- Accepted by Catholic, Orthodox and most Protestant churches. The Oriental Orthodox churches (Coptic, Armenian, Ethiopian) did not accept it and use a "one incarnate nature" formula (miaphysitism).
# Key terms
- Incarnation: the eternal Son taking a full human nature.
- Hypostatic union: the union of the two natures in the one person.
- Communication of attributes: what is true of either nature can be said of the one person.
# Positions rejected by the councils
- Arianism: the Son is a created being (Nicaea, 325).
- Apollinarianism: Jesus had a divine mind in place of a human one (Constantinople, 381).
- Nestorianism: two persons joined together (Ephesus, 431).
- Eutychianism: the natures blended into one (Chalcedon, 451).
- Monothelitism: Christ had only one will (Constantinople, 681).
- Docetism: Jesus only seemed to be human (opposed in 1 John 4:2–3).
# Philippians 2:7, "he emptied himself"
- Classic reading: he emptied himself by taking on a servant's nature, not by giving up any divine attribute.
- Kenotic views: he gave up, or did not use, some divine attributes (such as omniscience) during his earthly life (19th-century German and British theologians; some modern evangelicals).
# Debated between traditions
- The "extra Calvinisticum": Reformed theology holds the Son was not confined to his human body while incarnate; Lutheran theology emphasises that his human nature shares in divine attributes such as omnipresence.
- Impeccability: whether Christ was able not to sin (peccability) or not able to sin (impeccability); both views affirm he did not sin.`,
  ],
  [
    'holy-spirit',
    'The Holy Spirit & spiritual gifts',
    DOCTRINE,
    "The Spirit's person and work, and the debate over the miraculous gifts.",
    [
      ['John 14:15–17', 'Another Helper, the Spirit of truth, to be with you forever.'],
      ['1 Corinthians 12:4–11', 'Varieties of gifts, the same Spirit, each given for the common good.'],
      ['1 Corinthians 13:8–12', 'Prophecy and tongues will pass away "when the perfect comes".'],
    ],
    `# The Spirit's work in the New Testament
- New birth (John 3:5–8), indwelling (Romans 8:9), sealing (Ephesians 1:13), sanctification (Galatians 5:16–25), power for witness (Acts 1:8) and gifts (1 Corinthians 12).
# Views on the miraculous gifts
- Cessationism: tongues, prophecy and healing authenticated the apostles and laid the church's foundation, and ceased with them (B. B. Warfield; Richard Gaffin; John MacArthur).
- Continuationism: all the gifts continue today, tested by Scripture (Wayne Grudem; Sam Storms; many charismatic evangelicals).
- Pentecostal: all the gifts continue, and baptism in the Spirit is a distinct experience after conversion, usually evidenced by tongues (Assemblies of God and other Pentecostal denominations).
- Open but cautious: the gifts may continue, but particular claims are weighed carefully (D. A. Carson, "Showing the Spirit").
# Views on baptism in the Spirit
- At conversion: every believer is baptised in the Spirit when they come to faith (1 Corinthians 12:13); later experiences are fillings.
- Subsequent: a second experience after conversion that empowers for service (Pentecostal and Holiness traditions).
- Sacramental: the Spirit is given in baptism and, in Catholic and Orthodox churches, in confirmation or chrismation.
# Texts at the centre of the debate
- 1 Corinthians 13:8–12: "the perfect" is read as Christ's return (continuationist) or as the completed New Testament or mature church (some cessationists).
- Ephesians 2:20: apostles and prophets described as the church's foundation.
- Acts 2, 8, 10 and 19: whether the pattern of the Spirit's coming in Acts is a model for today or unique to the church's beginnings.`,
  ],
  [
    'scripture',
    'Scripture',
    DOCTRINE,
    'The Bible as God’s word: inspiration, authority, sufficiency and canon.',
    [
      ['2 Timothy 3:14–17', 'All Scripture is breathed out by God and profitable for teaching.'],
      ['2 Peter 1:19–21', 'Men spoke from God as they were carried along by the Holy Spirit.'],
      ['Psalm 19:7–11', 'The law of the Lord is perfect, reviving the soul.'],
    ],
    `# Key terms
- Inspiration: God breathed out Scripture through human authors.
- Inerrancy: Scripture is without error in all that it affirms (Chicago Statement on Biblical Inerrancy, 1978).
- Infallibility: Scripture does not fail in its purpose; some use the word to mean trustworthy in matters of faith and practice only.
- Sufficiency: Scripture contains everything needed for salvation and godly living.
- Clarity (perspicuity): its central message can be understood by ordinary readers.
# Views of inspiration and truthfulness
- Full inerrancy: without error in every subject it addresses, properly interpreted (B. B. Warfield; Chicago Statement).
- Limited inerrancy or infallibility: without error in matters of faith and practice, not necessarily in history or science (Fuller Theological Seminary's 1972 statement of faith).
- Neo-orthodox: Scripture is a human witness that becomes the word of God as God speaks through it (Karl Barth).
- Liberal: a record of human religious experience, authoritative to varying degrees.
# Views of authority
- Sola Scriptura (Protestant): Scripture is the final authority; creeds and tradition are subordinate to it.
- Roman Catholic: Scripture and Sacred Tradition form one deposit of faith, interpreted by the Magisterium.
- Eastern Orthodox: Scripture lives within Holy Tradition, including the ecumenical councils.
# The canon
- Protestant Old Testament: 39 books, matching the Hebrew Bible.
- Catholic Old Testament: adds the deuterocanonical books (Tobit, Judith, Wisdom, Sirach, Baruch, 1–2 Maccabees, and additions to Esther and Daniel), confirmed at Trent (1546).
- Orthodox Old Testament: includes these and several more (such as 1 Esdras and 3 Maccabees).
- New Testament: 27 books in all three traditions.`,
  ],
  [
    'creation',
    'Creation',
    DOCTRINE,
    'God as Creator, humanity in his image, and views on the days of Genesis 1.',
    [
      ['Genesis 1:1–5', 'In the beginning God created; the first day.'],
      ['Genesis 1:26–31', 'Humanity made in God’s image; everything very good.'],
      ['Genesis 2:1–3', 'God rests on the seventh day and blesses it.'],
    ],
    `# Points held in common
- God created everything out of nothing (ex nihilo).
- Creation is good, ordered and dependent on God.
- Humans uniquely bear God's image (Genesis 1:26–28).
# Views on the days of Genesis 1
- Young-earth creationism: six 24-hour days, about 6,000–10,000 years ago (Answers in Genesis; Creation Ministries International).
- Day-age (old-earth): each day is a long age (Hugh Ross, Reasons to Believe).
- Gap theory: a long gap between Genesis 1:1 and 1:2 (Scofield Bible).
- Framework view: the days are a literary structure, days 1–3 forming realms and days 4–6 filling them, not a timeline (Meredith Kline; Henri Blocher).
- Analogical days: God's workweek is presented by analogy with a human week (C. John Collins).
- Cosmic temple: Genesis 1 describes God inaugurating creation as his temple, assigning functions rather than making material (John Walton).
- Evolutionary creation (theistic evolution): God created through evolutionary processes (BioLogos; Francis Collins; Denis Alexander).
# Views on Adam and Eve
- Two historical individuals, the ancestors of all humanity, created directly by God (traditional view).
- Historical individuals chosen as representative heads of a wider early population (John Stott; Denis Alexander; Tim Keller).
- Archetypal or literary figures representing humanity (some evolutionary creationists).
- Romans 5:12–21 and 1 Corinthians 15:21–22 are central to the discussion.
# Views on death before the fall
- No death of any kind before the fall (most young-earth creationists).
- Animal death before the fall; human death came through sin (most old-earth views).
# Views on the image of God
- Substantive: capacities such as reason and moral awareness.
- Relational: the capacity for relationship with God and others.
- Functional: humanity's royal role of ruling creation on God's behalf (Genesis 1:26–28; Psalm 8).`,
  ],
  [
    'sin-and-the-fall',
    'Sin & the Fall',
    DOCTRINE,
    "Humanity's rebellion and its effects.",
    [
      ['Genesis 3:1–7', 'The serpent’s temptation; the man and woman eat and their eyes are opened.'],
      ['Romans 5:12–19', 'Sin and death through one man; grace and life through one man.'],
      ['Ephesians 2:1–3', 'Dead in trespasses and sins; by nature children of wrath.'],
    ],
    `# Biblical vocabulary
- Hebrew chata and Greek hamartia: missing the mark.
- Pesha and parabasis: rebellion, transgression.
- Avon: iniquity, guilt.
- Other pictures: debt (Matthew 6:12), slavery (John 8:34), defilement, death (Ephesians 2:1).
# Views on original sin
- Augustinian (realist): all humanity was present in Adam and shares his guilt and corrupted nature.
- Federal headship: Adam acted as humanity's representative, as Christ does for his people (Romans 5); his guilt is counted to all (most Reformed theology).
- Arminian and Wesleyan: all inherit a corrupted nature; prevenient grace restores the ability to respond to God.
- Eastern Orthodox ("ancestral sin"): all inherit mortality and a bent towards sin, not Adam's guilt.
- Semi-Pelagianism: people can make the first move towards God unaided (rejected at Orange, 529).
- Pelagianism: no inherited corruption; people can choose to live without sin (condemned at Carthage, 418).
# Total depravity (Reformed)
- Defined as sin affecting every part of human nature, so that people cannot turn to God unaided; not that people are as bad as they could be.
# Origin of the soul
- Traducianism: the soul is passed on from parents with the body (Tertullian; many Lutherans).
- Creationism: God creates each soul directly (Catholic teaching; many Reformed).`,
  ],
  [
    'atonement',
    'The atonement',
    DOCTRINE,
    "What Christ's death achieved, and how the church has explained it.",
    [
      ['Isaiah 53:4–6', 'Pierced for our transgressions; the Lord laid on him the iniquity of us all.'],
      ['Romans 3:23–26', 'Put forward as a propitiation by his blood, to show God’s righteousness.'],
      ['Colossians 2:13–15', 'The record of debt cancelled; the rulers and authorities disarmed.'],
    ],
    `# Main explanations (many traditions hold several together)
- Penal substitution: Christ bore the penalty for sin in place of sinners, satisfying God's justice (the Reformers; John Stott, "The Cross of Christ").
- Christus Victor: Christ defeated sin, death and the devil (early church; Gustaf Aulén).
- Ransom: Christ's life was given to free captives (early church; Mark 10:45).
- Satisfaction: Christ's death restores the honour due to God (Anselm, "Why God Became Man", 1098).
- Moral influence: the cross displays God's love and moves people to repent (Peter Abelard).
- Governmental: the cross upholds God's moral government as he forgives (Hugo Grotius).
- Recapitulation: Christ relives the human story faithfully as the new Adam (Irenaeus).
# Key terms
- Propitiation: turning away God's wrath. Expiation: removing or covering sin.
- The translation of hilasterion (Romans 3:25) is debated: propitiation (Leon Morris) or expiation (C. H. Dodd).
# Extent of the atonement
- Particular (definite) atonement: Christ died to secure the salvation of the elect (Reformed).
- General (unlimited) atonement: Christ died for all; its benefits are received by faith (Arminian, Wesleyan, Lutheran).
- Hypothetical universalism (Amyraldianism): sufficient for all, effective for the elect (Moïse Amyraut; John Davenant).`,
  ],
  [
    'salvation',
    'Salvation & justification',
    DOCTRINE,
    'How a person is made right with God, and the views that differ.',
    [
      ['Ephesians 2:8–10', 'Saved by grace through faith, not by works; created for good works.'],
      ['Romans 4:1–5', 'Abraham believed God, and it was counted to him as righteousness.'],
      ['James 2:21–24', 'A person is justified by works and not by faith alone.'],
    ],
    `# Key terms
- Justification: God's declaration that a person is righteous.
- Regeneration: new birth by the Spirit (John 3:3–8).
- Sanctification: growth in holiness.
- Adoption: being brought into God's family (Galatians 4:4–7).
- Glorification: final perfection at Christ's return (Romans 8:30).
# Views of justification
- Protestant (Reformation): justified by faith alone (sola fide); Christ's righteousness is credited (imputed) to the believer; good works are the fruit, not the ground (Augsburg Confession; Westminster Confession).
- Roman Catholic: justification is both an event and a process in which grace is infused, chiefly through the sacraments, with faith and works cooperating (Council of Trent, 1547).
- Eastern Orthodox: salvation is theosis, union with God and transformation into his likeness.
- New Perspective on Paul: "works of the law" are chiefly the markers of Jewish identity, and justification is God's declaration of who belongs to his covenant people (E. P. Sanders; N. T. Wright; James Dunn).
# Order of salvation
- Reformed: regeneration precedes and produces faith.
- Arminian: prevenient grace enables faith, and regeneration follows faith.
# Paul and James
- Different audiences and questions: Paul addresses the basis of right standing; James addresses what genuine faith looks like.
- "Justified" in James 2 is read either as "shown to be righteous" or as the final verdict that takes works into account.
# Perseverance
- Perseverance of the saints: those truly regenerate will persevere to the end (Reformed).
- Conditional security: a believer can fall away by abandoning faith (Arminian; Wesleyan).
- Lutheran: a believer can lose faith and salvation, and can be restored.
- Eternal security without perseverance: a person who once believed is saved regardless of later life (Free Grace theology; Zane Hodges).`,
  ],
  [
    'election',
    'Election & predestination',
    DOCTRINE,
    "God's choosing and human response: Calvinist, Arminian and other views.",
    [
      ['Ephesians 1:3–6', 'Chosen in him before the foundation of the world.'],
      ['Romans 9:14–18', 'It depends not on human will or exertion, but on God who has mercy.'],
      ['1 Timothy 2:3–6', 'God desires all people to be saved.'],
    ],
    `# Views
- Calvinist (Reformed): God unconditionally chooses some for salvation and his grace is effective. Often summarised as TULIP (Synod of Dort, 1619): total depravity, unconditional election, limited atonement, irresistible grace, perseverance of the saints.
- Arminian: election is based on God's foreknowledge of faith, or is corporate in Christ; prevenient grace enables all to respond, and grace can be resisted (Jacobus Arminius; the Remonstrants; John Wesley).
- Lutheran: election to salvation is unconditional, but there is no election to condemnation; those who are lost reject grace (Formula of Concord, 1577).
- Molinism: God's "middle knowledge" of what free creatures would choose in any circumstance lets him order a world in which they freely respond (Luis de Molina; William Lane Craig).
- Corporate election: God chooses a people in Christ, and individuals join that people by faith (Robert Shank; William Klein).
- Single and double predestination: some Reformed theologians hold that God actively decrees reprobation; others that he passes over the non-elect.
# How key texts are read
- Romans 9: individual election to salvation (Reformed) or God's choice of peoples for roles in history (many Arminians).
- John 6:44, "draws him": an effective drawing of the elect, or a drawing of all that can be resisted (compare John 12:32).
- 1 Timothy 2:4 and 2 Peter 3:9: God's desire for all to be saved, read either as his revealed wish distinct from his decree, or as a reason election cannot be unconditional.
# Points held in common
- Salvation is by grace, not merit.
- People are responsible to repent and believe.
- The gospel is to be offered to everyone.`,
  ],
  [
    'resurrection',
    'The resurrection',
    DOCTRINE,
    "Jesus' bodily resurrection, the future resurrection, and the time between.",
    [
      ['1 Corinthians 15:3–8', 'Of first importance: died, buried, raised on the third day, appeared.'],
      ['Luke 24:36–43', 'Touch me and see; a spirit does not have flesh and bones.'],
      ['Philippians 3:20–21', 'He will transform our lowly body to be like his glorious body.'],
    ],
    `# Its significance in the New Testament
- Declares Jesus to be the Son of God (Romans 1:4).
- Linked to justification (Romans 4:25).
- The firstfruits of the general resurrection (1 Corinthians 15:20).
# The intermediate state
- Conscious presence with Christ: the majority view (2 Corinthians 5:8; Philippians 1:23).
- Soul sleep: the dead are unconscious until the resurrection (Seventh-day Adventists; Christadelphians; some Anabaptists).
- Purgatory: a final purification before heaven (Roman Catholic teaching).
# The resurrection body
- Continuity: the same body, transformed (1 Corinthians 15:42–44, 53).
- "Spiritual body" (sōma pneumatikon) is read as a body animated by the Spirit, not a body made of spirit (N. T. Wright).
# The historical arguments
- The "minimal facts" approach (Gary Habermas; Michael Licona): facts granted by most scholars are the crucifixion, the disciples' belief that Jesus appeared to them, the conversion of Paul, the conversion of James, and (by a majority) the empty tomb.
- Alternative explanations proposed by sceptics: hallucination, stolen body, swoon, wrong tomb, legendary development.
- Major works: N. T. Wright, "The Resurrection of the Son of God" (2003); Michael Licona, "The Resurrection of Jesus" (2010); Dale Allison, "The Resurrection of Jesus" (2021).`,
  ],
  [
    'heaven-hell-judgement',
    'Heaven, hell & judgement',
    DOCTRINE,
    'The final judgement, the new creation, and views on hell.',
    [
      ['Matthew 25:41–46', 'Eternal punishment and eternal life.'],
      ['2 Thessalonians 1:6–10', 'Eternal destruction, away from the presence of the Lord.'],
      ['Revelation 21:1–4', 'A new heaven and a new earth; God dwells with his people.'],
    ],
    `# Views on hell
- Eternal conscious punishment: the traditional view of most of the church (Augustine; Aquinas; the Reformers; Jonathan Edwards).
- Conditional immortality (annihilationism): the unrepentant are finally destroyed rather than suffering forever (Edward Fudge, "The Fire That Consumes"; John Stott tentatively; John Wenham).
- Christian universalism: all will finally be reconciled to God (Origen; Gregory of Nyssa; today Robin Parry, David Bentley Hart).
# Key terms
- Sheol (Hebrew) and Hades (Greek): the realm of the dead.
- Gehenna: the Valley of Hinnom outside Jerusalem, used by Jesus for final judgement.
- Aiōnios: "eternal" or "of the age to come"; its meaning is central to the debate.
# The new creation
- Renewal: the present creation will be purified and renewed (Romans 8:19–21; most Reformed and Catholic theology; N. T. Wright, "Surprised by Hope").
- Replacement: the present creation will be destroyed and replaced (a common reading of 2 Peter 3:10–12; some Lutheran and dispensational theology).
# Judgement and believers
- Believers are not condemned (Romans 8:1) but their works are assessed (1 Corinthians 3:10–15; 2 Corinthians 5:10).
- Degrees of reward and of punishment are widely held from texts such as Luke 12:47–48 and Matthew 11:22.`,
  ],
  [
    'israel-and-the-church',
    'Israel & the church',
    DOCTRINE,
    "How God's promises to Israel relate to the church.",
    [
      ['Genesis 12:1–3', 'In you all the families of the earth shall be blessed.'],
      ['Romans 11:25–29', 'A partial hardening until the fullness of the Gentiles; all Israel will be saved.'],
      ['Galatians 3:26–29', 'If you are Christ’s, you are Abraham’s offspring, heirs according to promise.'],
    ],
    `# Views
- Classic dispensationalism: Israel and the church are two distinct peoples with distinct destinies; the promises to national Israel, including the land, will be fulfilled literally in a future millennium (John Nelson Darby; Scofield Bible; Charles Ryrie).
- Progressive dispensationalism: more continuity; Christ already reigns as David's heir, and a future for ethnic Israel remains (Craig Blaising; Darrell Bock).
- Covenant theology: one people of God under one covenant of grace; the church is Israel renewed and expanded (Westminster Confession; O. Palmer Robertson).
- Progressive covenantalism: the biblical covenants unfold to their fulfilment in Christ, and the church is the new covenant people (Peter Gentry and Stephen Wellum, "Kingdom through Covenant").
- Supersessionism: the church fulfils or replaces Israel in God's purposes. The term covers views from strong replacement to fulfilment.
# Romans 11:26, "all Israel will be saved"
- A future large-scale turning of Jewish people to Christ (many dispensationalists and many Reformed, such as John Murray).
- The full number of believing Jews through history.
- The whole people of God, Jew and Gentile together (Calvin; N. T. Wright).
# The land promise
- A future literal fulfilment for national Israel.
- Fulfilled typologically in Christ and expanded to the whole renewed earth (Romans 4:13; Hebrews 11:16).`,
  ],
  [
    'baptism',
    'Baptism',
    CHURCH,
    'Who should be baptised, what it means, and how.',
    [
      ['Acts 2:37–41', 'Repent and be baptised; about three thousand were added.'],
      ['Romans 6:1–4', 'Buried with him by baptism into death, to walk in newness of life.'],
      ['Colossians 2:11–12', 'A circumcision made without hands; buried with him in baptism.'],
    ],
    `# Who should be baptised
- Believer's baptism (credobaptism): those who profess faith (Baptists, Pentecostals, Churches of Christ, many independent churches). Argues that every clear New Testament example follows faith.
- Infant baptism (paedobaptism): believers and their children (Catholic, Orthodox, Anglican, Lutheran, Presbyterian, Methodist). Argues from covenant continuity with circumcision (Colossians 2:11–12) and the household baptisms (Acts 16:15, 33; 1 Corinthians 1:16).
# What baptism does
- Sacramental regeneration: God gives new birth through baptism (Catholic and Orthodox teaching; Lutherans in their own form).
- Sign and seal of the covenant: a sign of God's promise, sealed to those who believe (Reformed).
- Ordinance: an act of obedience that testifies to faith already present (Baptist and many evangelicals).
# Mode
- Immersion, pouring (affusion) or sprinkling (aspersion).
- The Greek baptizō commonly means to dip or immerse; the Didache (about AD 100) permits pouring when there is insufficient water.
# Related questions
- Rebaptism: most credobaptist churches baptise people baptised as infants; paedobaptist churches regard that as a repeat of a valid baptism.
- Baptism and church membership: churches differ on whether believer's baptism is required for membership.`,
  ],
  [
    'lords-supper',
    "The Lord's Supper",
    CHURCH,
    'Communion: what it means and how Christ is present.',
    [
      ['Luke 22:17–20', 'This is my body; this cup is the new covenant in my blood.'],
      ['1 Corinthians 10:16–17', 'A participation in the blood and body of Christ; one bread, one body.'],
      ['1 Corinthians 11:23–26', 'As often as you eat and drink, you proclaim the Lord’s death until he comes.'],
    ],
    `# Names
- The Lord's Supper, Holy Communion, the Eucharist ("thanksgiving"), the Mass, the Divine Liturgy, the breaking of bread.
# Views of Christ's presence
- Transubstantiation (Roman Catholic): the substance of the bread and wine becomes Christ's body and blood while the appearances remain (Fourth Lateran Council, 1215; Trent).
- Eastern Orthodox: a real change in the elements, without defining how.
- Sacramental union (Lutheran): Christ's body and blood are truly present "in, with and under" the bread and wine.
- Spiritual real presence (Reformed): Christ is truly present by the Spirit, and believers feed on him by faith (Calvin; Westminster Confession 29).
- Memorial (Zwingli; many Baptists): a remembrance and proclamation of Christ's death.
# Sacrifice
- Catholic and Orthodox teaching: the Mass makes present the one sacrifice of Christ.
- Protestant teaching: a memorial of a finished sacrifice, offered once for all (Hebrews 10:10–14).
# Practice
- Admission: open (all baptised believers), close (those of like faith) or closed (members of that church or denomination).
- Frequency: weekly, monthly or quarterly.
- Elements: wine or grape juice; leavened or unleavened bread; one cup or individual cups.
- Paedocommunion: whether baptised children may receive (practised by the Orthodox and some Reformed churches).`,
  ],
  [
    'church-leadership',
    'Church leadership',
    CHURCH,
    'Elders, deacons, models of church government, and women in ministry.',
    [
      ['1 Timothy 3:1–7', 'Qualifications for an overseer.'],
      ['1 Peter 5:1–4', 'Shepherd the flock of God, not domineering, but being examples.'],
      ['1 Timothy 2:11–15', 'A central text in the debate over women teaching and exercising authority.'],
    ],
    `# Models of church government
- Episcopal: bishops oversee clergy and congregations (Catholic, Orthodox, Anglican, many Methodists).
- Presbyterian: elders govern locally (session) and in wider courts (presbytery, general assembly).
- Congregational: the local congregation is the final earthly authority under Christ, often elder-led (Baptists, many independent churches).
# Offices
- Elder, overseer and pastor (presbyteros, episkopos, poimēn) are generally treated as one office in the New Testament by Protestant traditions; episcopal churches distinguish bishops from presbyters.
- Deacons serve practical needs; Acts 6:1–6 is often taken as the pattern.
- Single-elder (senior pastor) and plural-elder models are both practised.
# Women in ministry
- Complementarian: men and women are equal in worth; the office of elder or senior pastor is restricted to qualified men (Council on Biblical Manhood and Womanhood; Wayne Grudem; Thomas Schreiner). Views differ on women preaching, teaching mixed adult groups, and serving as deacons.
- Egalitarian: every office is open to women and men according to gifting (Christians for Biblical Equality; Gordon Fee; Philip Payne).
# Texts at the centre of the debate
- 1 Timothy 2:12: the meaning of authentein ("exercise authority" or "domineer") and whether the restriction is universal or tied to the situation in Ephesus.
- 1 Corinthians 14:34–35: silence in the churches, read alongside women praying and prophesying in 11:5.
- Romans 16:1–7: Phoebe as diakonos (deacon or servant) and Junia "well known to the apostles" or "outstanding among the apostles".
- Galatians 3:28: equality in Christ, applied to salvation only or also to roles.`,
  ],
  [
    'worship',
    'Worship',
    CHURCH,
    'Whole-life worship and the gathered church.',
    [
      ['John 4:21–24', 'True worshippers will worship the Father in spirit and truth.'],
      ['Romans 12:1–2', 'Present your bodies as a living sacrifice: your spiritual worship.'],
      ['Colossians 3:16–17', 'Psalms, hymns and spiritual songs, teaching and admonishing one another.'],
    ],
    `# Definitions
- All of life offered to God (Romans 12:1).
- The gathered church meeting with God and one another (Hebrews 10:24–25).
# Principles for gathered worship
- Regulative principle: only what Scripture commands or clearly implies (Reformed and Presbyterian; Westminster Confession 21.1).
- Normative principle: anything Scripture does not forbid, ordered by wisdom (Lutheran, Anglican, most evangelicals).
# Debated practices
- Exclusive psalmody: singing only the Psalms (some Presbyterian churches).
- Instruments: unaccompanied singing only (Churches of Christ, some Reformed churches) or instruments permitted.
- The church calendar: observed (Catholic, Orthodox, Anglican, Lutheran) or limited to the Lord's Day.
# Forms
- Liturgical: set orders of service and prayers (Book of Common Prayer; Catholic and Orthodox liturgies).
- Free church: services shaped by the local church.
- Charismatic: extended sung worship with space for spiritual gifts.`,
  ],
  [
    'evangelism',
    'Evangelism & mission',
    CHURCH,
    'Sharing the gospel, and questions about those who have not heard.',
    [
      ['Matthew 28:18–20', 'Go and make disciples of all nations.'],
      ['Romans 10:13–17', 'How are they to hear without someone preaching?'],
      ['1 Peter 3:15–16', 'Always be prepared to make a defence for the hope that is in you.'],
    ],
    `# Gospel outlines
- Two Ways to Live (Phillip Jensen and Tony Payne, Sydney): God's rule, our rebellion, God's judgement, Jesus' death, Jesus' resurrection, two ways to live.
- The Bridge illustration; the Romans Road (Romans 3:23; 6:23; 5:8; 10:9).
- The big story: creation, fall, redemption, new creation.
# Approaches
- Proclamation: preaching and public presentation.
- Personal: conversation, hospitality and friendship.
- Apologetic: answering objections.
- Holistic mission: word and deed together (Lausanne Covenant, 1974).
# Apologetic methods
- Classical: arguments for God's existence first, then evidence for Christianity (William Lane Craig).
- Evidential: historical evidence, especially for the resurrection (Gary Habermas).
- Presuppositional: shows that non-Christian worldviews cannot account for reason and morality (Cornelius Van Til; Greg Bahnsen).
- Cumulative case: many lines of evidence taken together (C. S. Lewis; Basil Mitchell).
# Those who never hear the gospel
- Exclusivism (particularism): conscious faith in Christ is necessary (John 14:6; Acts 4:12; Romans 10:14).
- Inclusivism: some may be saved through Christ without explicit knowledge of him (Clark Pinnock; John Sanders; Catholic teaching since Vatican II).
- Post-mortem evangelism: an opportunity to respond after death (George Lindbeck; some read 1 Peter 3:19 and 4:6 this way).
- Pluralism: many religions are valid paths to God (John Hick). Rejected by the historic creeds.`,
  ],
  [
    'discipleship',
    'Discipleship',
    CHURCH,
    'Following Jesus and growing to maturity.',
    [
      ['Luke 9:23–25', 'Deny yourself, take up your cross daily, and follow me.'],
      ['2 Timothy 2:1–2', 'Entrust what you have heard to faithful men who will teach others.'],
      ['Colossians 1:28–29', 'That we may present everyone mature in Christ.'],
    ],
    `# The word
- Greek mathētēs: a learner or apprentice; used about 260 times in the Gospels and Acts.
# Models
- One-to-one Bible reading (David Helm; Christianity Explained, Christianity Explored).
- Small groups, mentoring and courses (such as Alpha).
- Multiplication: training people who train others (2 Timothy 2:2; Colin Marshall and Tony Payne, "The Trellis and the Vine").
# Spiritual disciplines
- Commonly listed: Bible reading and meditation, prayer, fasting, solitude, worship, service, giving, fellowship and confession (Richard Foster, "Celebration of Discipline"; Donald Whitney).
# The Lordship salvation debate
- Lordship salvation: saving faith includes submission to Christ as Lord, and true faith produces obedience (John MacArthur, "The Gospel According to Jesus").
- Free Grace: salvation requires faith alone, and discipleship is a separate, later commitment (Zane Hodges; Charles Ryrie).
# Marks of maturity in the New Testament
- Love (1 Corinthians 13), Christlike character (Galatians 5:22–23), doctrinal stability (Ephesians 4:13–14) and service.`,
  ],
  [
    'church-unity',
    'Church unity & conflict',
    CHURCH,
    'Unity, disagreement and church discipline.',
    [
      ['John 17:20–23', 'That they may all be one, so that the world may believe.'],
      ['Ephesians 4:1–6', 'Eager to maintain the unity of the Spirit in the bond of peace.'],
      ['Matthew 18:15–17', 'Go to your brother; then take one or two others; then tell it to the church.'],
    ],
    `# Theological triage (Albert Mohler)
- First-order: essential to the gospel (the Trinity, the deity of Christ, justification by faith, the resurrection).
- Second-order: commonly divide churches and denominations but not the gospel (baptism, church government, women in ministry).
- Third-order: Christians can differ within one church (millennial views, worship style).
# Views of Christian unity
- Visible institutional unity: the goal is one visible church (Catholic and Orthodox teaching; the World Council of Churches).
- Spiritual unity: all true believers are already one in Christ, expressed through cooperation across denominations (Lausanne Movement; Evangelical Alliance).
# Church discipline
- The steps of Matthew 18:15–17: privately, then with witnesses, then before the church.
- Excommunication: 1 Corinthians 5:1–13. Restoration: 2 Corinthians 2:5–11; Galatians 6:1.
- Practice ranges from formal discipline by elders or the congregation to little formal discipline at all.
# Disputable matters
- Romans 14:1–15:7: food and days, often applied to matters of conscience.
- "In essentials unity, in non-essentials liberty, in all things charity" (Rupertus Meldenius, about 1627).`,
  ],
  [
    'prayer',
    'Prayer',
    LIVING,
    'How and why Christians pray, and the debated questions.',
    [
      ['Matthew 6:9–13', 'The Lord’s Prayer.'],
      ['Luke 11:9–13', 'Ask, seek, knock; the Father gives the Holy Spirit to those who ask.'],
      ['Romans 8:26–27', 'The Spirit helps us in our weakness and intercedes for us.'],
    ],
    `# Forms of prayer
- Adoration, confession, thanksgiving and supplication (often taught as ACTS).
- Intercession: prayer for others.
- Lament: complaint and petition in distress (about a third of the Psalms).
- Liturgical prayer, extemporary prayer, praying Scripture, the daily office.
# Prayer and God's sovereignty
- Classical theism: God has ordained both outcomes and the prayers through which he brings them about (Augustine; Aquinas; Calvin).
- Arminian: God responds to free requests he foreknew.
- Open theism: the future is partly open, and prayer can change what God does (Clark Pinnock; Gregory Boyd). Rejected by most evangelical bodies.
# Prayer for healing
- Healing is guaranteed in the atonement for those with faith (Word of Faith teaching; Isaiah 53:5 read physically).
- God heals as he wills now, with complete healing at the resurrection (most evangelical, Reformed and Catholic teaching).
- Anointing with oil and prayer by elders (James 5:14–15); the Catholic sacrament of the anointing of the sick.
# Praying to saints and for the dead
- Catholic and Orthodox: asking departed saints to intercede, and praying for the dead.
- Protestant: prayer is addressed to God alone through Christ (1 Timothy 2:5).`,
  ],
  [
    'holiness',
    'Holiness & sanctification',
    LIVING,
    'Growth in holiness and views on how change happens.',
    [
      ['1 Thessalonians 4:3–8', 'This is the will of God, your sanctification.'],
      ['Romans 6:11–14', 'Consider yourselves dead to sin and alive to God in Christ Jesus.'],
      ['2 Corinthians 3:18', 'Being transformed into the same image from one degree of glory to another.'],
    ],
    `# Two senses of sanctification
- Definitive: set apart as holy at conversion (1 Corinthians 6:11).
- Progressive: growth in holiness through life (2 Corinthians 3:18).
# Views on how growth happens
- Reformed: lifelong, progressive growth by grace through ordinary means (the word, prayer, sacraments, fellowship), with sin remaining until glorification (John Owen; J. I. Packer).
- Lutheran: sanctification flows from continually returning to the gospel of justification (Gerhard Forde).
- Wesleyan-Holiness: entire sanctification, a second work of grace in which love becomes perfect; not sinlessness (John Wesley; Church of the Nazarene).
- Keswick (Higher Life): a crisis of surrender leads to a life of victory by faith (Hannah Whitall Smith; early Keswick Convention).
- Pentecostal: empowerment through baptism in the Spirit.
- Catholic: growth in sanctifying grace through the sacraments and cooperation with grace.
# Romans 7:14–25
- Paul describing his experience as a believer (Augustine in later life; Luther; Calvin; J. I. Packer).
- Paul describing life under the law without the Spirit (many early church writers; Douglas Moo; much recent scholarship).`,
  ],
  [
    'forgiveness',
    'Forgiveness',
    LIVING,
    "God's forgiveness and forgiving others.",
    [
      ['Matthew 6:12–15', 'Forgive us our debts, as we also have forgiven our debtors.'],
      ['Luke 17:3–4', 'If he repents, forgive him.'],
      ['Ephesians 4:31–32', 'Forgiving one another, as God in Christ forgave you.'],
    ],
    `# Distinctions commonly drawn
- Forgiveness: releasing the debt and the right to repay.
- Reconciliation: restoring the relationship; requires repentance and rebuilt trust.
- Forgiveness is distinguished from excusing, forgetting, or removing consequences, including legal ones.
# Views on the conditions for forgiving others
- Conditional: forgiveness is granted when the offender repents (Luke 17:3), with a constant readiness to forgive (Chris Brauns, "Unpacking Forgiveness").
- Unconditional: forgiveness is extended from the heart whether or not the offender repents (Mark 11:25), even where reconciliation is not possible.
# Confession and God's forgiveness
- Catholic and Orthodox: the sacrament of confession (penance, reconciliation) with absolution by a priest.
- Lutheran and Anglican: private confession and absolution available but not required.
- Most Protestants: confession directly to God (1 John 1:9) and to one another (James 5:16).
# The unforgivable sin (Mark 3:28–30)
- Attributing the Spirit's work in Jesus to Satan, in that historical setting.
- Final, persistent rejection of the Spirit's witness to Christ.`,
  ],
  [
    'marriage',
    'Marriage',
    LIVING,
    'Marriage in Scripture, views on roles, and divorce and remarriage.',
    [
      ['Genesis 2:22–24', 'A man shall leave his father and mother and hold fast to his wife.'],
      ['Matthew 19:3–9', 'What God has joined together, let not man separate.'],
      ['Ephesians 5:21–28', 'Submitting to one another; husbands, love your wives as Christ loved the church.'],
    ],
    `# Purposes named in Scripture and tradition
- Companionship (Genesis 2:18), one-flesh union, children (Genesis 1:28), and a picture of Christ and the church (Ephesians 5:32).
# Nature of marriage
- Sacrament: Catholic and Orthodox teaching.
- Covenant: most Protestant traditions (Malachi 2:14).
# Views on roles
- Complementarian: equal in worth with distinct roles; the husband leads in self-giving love and the wife responds to that leadership (Danvers Statement, 1987).
- Egalitarian: mutual submission with no roles assigned by sex (Ephesians 5:21; Christians for Biblical Equality).
# Divorce and remarriage
- No divorce, or no remarriage while a spouse lives (Catholic teaching, with annulment; some Protestants, such as Gordon Wenham).
- Divorce permitted for adultery and desertion, with freedom to remarry (Matthew 19:9; 1 Corinthians 7:15; Westminster Confession 24.5–6).
- Wider grounds: neglect and abuse also break the marriage covenant, read from Exodus 21:10–11 (David Instone-Brewer).
- Orthodox practice: remarriage permitted in some circumstances, with a penitential rite.
# Singleness
- Presented as a gift alongside marriage (1 Corinthians 7:7–8, 32–35; Matthew 19:12).`,
  ],
  [
    'parenting',
    'Parenting & family',
    LIVING,
    'Raising children in the faith, discipline and family life.',
    [
      ['Deuteronomy 6:4–9', 'Teach them diligently to your children when you sit, walk, lie down and rise.'],
      ['Ephesians 6:1–4', 'Children, obey; fathers, do not provoke your children to anger.'],
      ['Proverbs 22:6', 'Train up a child in the way he should go.'],
    ],
    `# Themes in Scripture
- Passing on faith through daily life as well as formal teaching (Deuteronomy 6; Psalm 78:1–8).
- Discipline as an expression of love (Hebrews 12:5–11).
- Children as a gift (Psalm 127:3–5).
# Reading Proverbs 22:6
- A promise that a well-trained child will remain faithful.
- A general principle of wisdom rather than a guarantee (the majority view among commentators, e.g. Bruce Waltke).
- "In the way he should go" is also read as "according to his way", that is, suited to the child.
# Debated questions
- Physical discipline: some read "the rod" (Proverbs 13:24; 23:13–14) as approving smacking; others as a figure for discipline generally. Laws differ by country and state.
- Schooling: home, Christian and public schooling are each defended.
- Children and the covenant: paedobaptist traditions treat children of believers as members of the covenant community; credobaptist traditions look for a personal profession of faith.
- Children who die before they can believe: views include an age of accountability, the salvation of all who die in infancy (Charles Spurgeon; B. B. Warfield), and the salvation of elect infants (Westminster Confession 10.3).`,
  ],
  [
    'generosity',
    'Generosity & giving',
    LIVING,
    'Money, giving, tithing and contentment.',
    [
      ['2 Corinthians 9:6–8', 'Each one must give as he has decided; God loves a cheerful giver.'],
      ['Malachi 3:8–10', 'Bring the full tithe into the storehouse.'],
      ['1 Timothy 6:17–19', 'Charge the rich to do good, to be rich in good works, generous and ready to share.'],
    ],
    `# The tithe in Scripture
- Abraham to Melchizedek (Genesis 14:20); Jacob's vow (Genesis 28:22).
- The Mosaic law sets out several tithes, for the Levites, for festivals and for the poor (Numbers 18; Deuteronomy 14).
- Jesus refers to tithing in Matthew 23:23.
# Views on the tithe today
- Binding standard: ten per cent to the local church as a baseline (Malachi 3:10).
- Benchmark: not commanded in the New Testament, but a useful starting point for generous giving (Randy Alcorn).
- Grace giving: the New Testament gives principles rather than a percentage: regular, proportional, sacrificial and cheerful (1 Corinthians 16:2; 2 Corinthians 8–9).
- Storehouse: debated whether giving should go first to the local church or may go to any gospel work.
# Prosperity teaching
- Teaches that faith and giving bring financial blessing and health (Kenneth Copeland; Kenneth Hagin; Word of Faith movement).
- Critiqued by many evangelical bodies, such as the Lausanne Movement's Cape Town Commitment (2010).
# Contentment and wealth in the New Testament
- Warnings about wealth (Matthew 6:19–24; 1 Timothy 6:9–10), contentment (Philippians 4:11–13), and provision for the poor (Galatians 2:10; Acts 4:32–35).`,
  ],
  [
    'work',
    'Work & vocation',
    LIVING,
    'Work as good, frustrated and redeemed; every calling serving God.',
    [
      ['Genesis 2:15', 'The man put in the garden to work it and keep it.'],
      ['Ecclesiastes 2:22–25', 'Toil under the sun, and enjoyment as the gift of God.'],
      ['Colossians 3:22–24', 'Work heartily, as for the Lord and not for men.'],
    ],
    `# Themes in Scripture
- Work given before the fall (Genesis 2:15).
- Work frustrated after the fall (Genesis 3:17–19).
- Work done for the Lord (Colossians 3:23).
# Views
- Sacred and secular divide: only church ministry counts as serving God. Widely critiqued, but common in practice.
- Vocation (Luther): every lawful calling serves God by serving one's neighbour.
- Cultural mandate (Abraham Kuyper; neo-Calvinism): work develops creation and culture under Christ's rule.
- Two kingdoms (Lutheran and some Reformed): the church's mission is distinct from the common work of the civil sphere (David VanDrunen).
# Does work carry into the new creation?
- Continuity: good work will be purified and carried into the new creation (Isaiah 60; Revelation 21:24–26; Miroslav Volf; N. T. Wright).
- Discontinuity: present work is good but temporary (2 Peter 3:10).
# Other questions
- Rest and work: the Sabbath pattern (Exodus 20:8–11).
- Work and provision: 2 Thessalonians 3:10; 1 Timothy 5:8.`,
  ],
  [
    'rest-and-sabbath',
    'Rest & Sabbath',
    LIVING,
    'The Sabbath command, rest in Christ, and the Lord’s Day.',
    [
      ['Exodus 20:8–11', 'Remember the Sabbath day, to keep it holy.'],
      ['Mark 2:23–28', 'The Sabbath was made for man; the Son of Man is lord even of the Sabbath.'],
      ['Colossians 2:16–17', 'Let no one pass judgement on you about a Sabbath: a shadow of the things to come.'],
    ],
    `# Views
- Christian Sabbath: the Sabbath command continues, transferred to Sunday, the Lord's Day (Westminster Confession 21.7–8; the Puritans).
- Seventh-day Sabbath: Saturday remains binding (Seventh-day Adventists; Seventh Day Baptists).
- Fulfilled in Christ: the Sabbath is fulfilled in the rest Christ gives; Sunday gathering is a New Testament pattern, and a rhythm of rest is wise but not commanded (many Lutherans and Baptists; D. A. Carson, ed., "From Sabbath to Lord's Day").
# Hebrews 3:7–4:11
- "A Sabbath rest remains for the people of God": read as salvation rest entered now by faith, a future rest, or both.
# The Lord's Day in the early church
- Gathering on the first day of the week (Acts 20:7; 1 Corinthians 16:2; Revelation 1:10).
- The Didache (14) and Justin Martyr (First Apology 67, about AD 155) describe Sunday worship.
# Romans 14:5–6
- One person esteems one day above another: read as covering the Sabbath (fulfilment view) or only Jewish festival days (Christian Sabbath view).`,
  ],
  [
    'anxiety',
    'Anxiety & worry',
    PASTORAL,
    'Worry in Scripture, and views on faith and mental health care.',
    [
      ['Matthew 6:31–34', 'Do not be anxious about tomorrow; seek first the kingdom of God.'],
      ['Philippians 4:4–7', 'Do not be anxious about anything; the peace of God will guard your hearts.'],
      ['1 Peter 5:6–7', 'Casting all your anxieties on him, because he cares for you.'],
    ],
    `# Vocabulary
- Greek merimna and merimnaō: anxiety, care, concern. Used negatively (Matthew 6:25–34) and positively, as Paul's concern for the churches (2 Corinthians 11:28; Philippians 2:20).
- Jesus is described as "greatly distressed and troubled" in Gethsemane (Mark 14:33–34).
# Views on anxiety and sin
- Worry as distrust of God, addressed directly by the commands not to be anxious.
- A distinction between sinful worry and anxiety as an emotion or medical condition, which is not in itself sin.
# Approaches to faith and mental health care
- Biblical (nouthetic) counselling: Scripture is sufficient for counselling, and secular psychology is treated with caution (Jay Adams; the Association of Certified Biblical Counselors).
- Integration: Scripture and psychology are both sources of truth to be integrated (Gary Collins; the Christian Association for Psychological Studies).
- Christian psychology: develops psychology from Christian foundations (Eric Johnson).
- Medical: anxiety disorders as health conditions treated with therapy and medication; widely held alongside the other approaches.`,
  ],
  [
    'suffering',
    'Suffering & the goodness of God',
    PASTORAL,
    'The problem of evil and the main Christian responses.',
    [
      ['Romans 8:18–23', 'The sufferings of this present time; creation groans awaiting redemption.'],
      ['2 Corinthians 4:16–18', 'This light momentary affliction is preparing an eternal weight of glory.'],
      ['James 1:2–4', 'The testing of your faith produces steadfastness.'],
    ],
    `# The problem of evil
- Logical form: the existence of evil is said to be incompatible with an all-good, all-powerful God (J. L. Mackie).
- Evidential form: the amount and kinds of evil make God's existence unlikely (William Rowe).
# Responses (theodicies and defences)
- Free will defence: a world with free creatures capable of love must allow the possibility of evil (Alvin Plantinga, "God, Freedom, and Evil", 1974).
- Soul-making: suffering is part of forming mature moral character (Irenaeus; John Hick, "Evil and the God of Love").
- The fall: natural and moral evil entered through human sin, and creation is subject to futility (Romans 8:20–22).
- Greater good: God permits evil for goods that could not otherwise exist (Augustine; Aquinas).
- Sceptical theism: humans are not in a position to know God's reasons (Stephen Wykstra; Job 38–42).
- Christological: God enters suffering in Christ (Jürgen Moltmann, "The Crucified God").
# Can God suffer?
- Impassibility: God is not subject to emotional change or suffering in his divine nature; Christ suffered in his human nature (classical theism; the creeds; Thomas Weinandy).
- Passibility: God suffers with his creation (Jürgen Moltmann; many modern theologians).
# Lament in Scripture
- Around a third of the Psalms are laments, and the book of Lamentations is wholly lament.`,
  ],
  [
    'grief',
    'Grief & loss',
    PASTORAL,
    'Death, mourning and hope: what Scripture says and where Christians differ.',
    [
      ['1 Thessalonians 4:13–14', 'Grieve, but not as others who have no hope.'],
      ['John 11:32–36', 'Jesus wept.'],
      ['Revelation 21:3–4', 'Death shall be no more, neither mourning nor crying nor pain.'],
    ],
    `# Mourning in Scripture
- Practices included weeping, sackcloth, fasting and set periods of mourning (Genesis 50:10; 2 Samuel 1:11–12).
- Lament psalms and Lamentations give voice to grief.
- Jesus weeps at Lazarus' tomb (John 11:35).
# Views on the dead
- The intermediate state: conscious presence with Christ, soul sleep, or purgatory (see The resurrection).
- Prayer for the dead: practised in Catholic and Orthodox churches (2 Maccabees 12:44–45); not practised in most Protestant churches.
# Infants and young children who die
- Age of accountability: those who die before they can understand are saved.
- All who die in infancy are elect and saved (Charles Spurgeon; B. B. Warfield; Ronald Nash).
- Elect infants are saved (Westminster Confession 10.3), leaving the question open.
- Catholic teaching entrusts them to God's mercy (Catechism 1261); limbo was a historical theological opinion, never defined doctrine.
- 2 Samuel 12:23, "I shall go to him", is read as hope of reunion or simply as a reference to death.
# Suicide in church teaching
- Historically treated as a grave sin, with funeral rites often refused (Augustine; Aquinas).
- Current Catholic teaching notes that responsibility can be diminished, and that the Church prays for those who have taken their own lives (Catechism 2282–2283).
- Most Protestant traditions hold that suicide does not cancel salvation for a believer.`,
  ],
  [
    'doubt',
    'Doubt & faith',
    PASTORAL,
    'Kinds of doubt, the nature of faith, and views on assurance.',
    [
      ['Mark 9:20–24', 'I believe; help my unbelief!'],
      ['John 20:24–29', 'Thomas: put your finger here; do not disbelieve, but believe.'],
      ['Jude 20–23', 'Have mercy on those who doubt.'],
    ],
    `# Kinds of doubt
- Intellectual: questions about evidence, science or the Bible.
- Emotional: God feels absent or prayer seems unanswered.
- Experiential: arising from suffering, or from being hurt by church.
# Elements of faith (Reformation analysis)
- Notitia: knowledge of the content.
- Assensus: agreement that it is true.
- Fiducia: personal trust.
# Doubt and unbelief
- Doubt is commonly distinguished from unbelief, a settled refusal to trust (Os Guinness, "God in the Dark").
- Biblical examples of doubt include John the Baptist (Matthew 11:2–6), the disciples (Matthew 28:17) and Thomas (John 20:24–29).
# Views on assurance of salvation
- Assurance belongs to the essence of saving faith (Luther; Calvin).
- Assurance is not of the essence of faith; a true believer may wait long for it (Westminster Confession 18.3).
- Catholic teaching: no one can know with certainty of faith that they are in grace, apart from special revelation (Council of Trent).
- Grounds of assurance commonly named: the promises of God, the inner witness of the Spirit (Romans 8:16), and the evidence of a changed life (1 John).`,
  ],
  [
    'reliability-of-the-bible',
    'Reliability of the Bible',
    APOLOGETICS,
    'Manuscripts, dating, archaeology and the canon.',
    [
      ['Luke 1:1–4', 'An orderly account from those who were eyewitnesses from the beginning.'],
      ['2 Peter 1:16–18', 'We were eyewitnesses of his majesty.'],
      ['1 John 1:1–3', 'That which we have heard, seen with our eyes and touched with our hands.'],
    ],
    `# Manuscripts
- Over 5,800 Greek New Testament manuscripts survive, plus thousands in Latin, Syriac, Coptic and other languages.
- The earliest fragment widely cited is P52 (John 18), usually dated about AD 125–175.
- Most variants are spelling and word order; textual critics generally agree no core doctrine rests on a disputed reading (Bruce Metzger; Daniel Wallace). Bart Ehrman emphasises the number and significance of variants.
- The Dead Sea Scrolls (found from 1947) include a near-complete Isaiah scroll about 1,000 years older than the previous oldest Hebrew manuscripts, and very close to them.
# Dating
- Paul's undisputed letters: about AD 48–62.
- The Gospels: most scholars date Mark about AD 65–75 and the other Gospels about AD 75–100; some date all the Synoptics before AD 70 (John A. T. Robinson, "Redating the New Testament").
- 1 Corinthians 15:3–7 preserves a creed most scholars date to within a few years of the crucifixion.
# Archaeology and external sources
- Finds that bear on the text: the Pilate Stone (Caesarea), the Pool of Bethesda (John 5), the Pool of Siloam (John 9), the Tel Dan inscription naming the "House of David", and the Caiaphas ossuary.
- Non-Christian writers who mention Jesus or early Christians: Tacitus (Annals 15.44), Josephus (Antiquities 18 and 20), Pliny the Younger (Letters 10.96).
# The canon
- Criteria used in the early church: apostolic origin, consistency with the rule of faith, and wide use in the churches.
- Athanasius' Festal Letter of 367 is the earliest list of exactly the 27 New Testament books; the Councils of Hippo (393) and Carthage (397) affirmed them.`,
  ],
]

/**
 * Space notes out for reading: a blank line before each heading and between
 * top-level points (a heading's first point and a point's sub-points stay close).
 */
function spaced(notes: string): string {
  const out: string[] = []
  for (const line of notes.split('\n')) {
    const top = line.startsWith('# ') || line.startsWith('- ')
    if (top && out.length && !out[out.length - 1].startsWith('# ')) out.push('')
    out.push(line)
  }
  return out.join('\n')
}

/** Version 2 of the starter topics (updatedAt 2: newer than the first set, older than any real edit). */
export const SEED_TOPICS: MinistryTopic[] = SEED.map(([id, name, category, summary, passages, notes]) => ({
  id: `mt-${id}`,
  name,
  category,
  summary,
  passages: passages.map(([ref, note], i) => ({ id: `mt-${id}-v2-${i + 1}`, ref, note })),
  notes: spaced(notes),
  status: null,
  createdAt: 1,
  updatedAt: 2,
}))

/** A short fingerprint of a piece of text. */
const fp = (s: string) => {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36)
}

/** Fingerprints (summary.passages.notes) of the first starter set, to tell untouched parts from your edits. */
const FIRST_SET: Record<string, string> = {"eschatology":"1rgh6z5.lsu7oz.2tyy8n","trinity":"4ft7pm.3p0z21.91nx07","person-of-christ":"k3qxhq.1sbig8x.phsgz9","holy-spirit":"14g00ov.1ar4vr9.3q7qi0","scripture":"lvi9wz.gss6v5.1dlh8st","creation":"1pb78ky.1349vf0.1whf1y9","sin-and-the-fall":"10tvfk8.1hamkl.pqma8r","atonement":"5e5xgp.rs5uad.gljxof","salvation":"1vihb71.lawiky.gg2nsx","election":"apqnnt.1j12hqc.qp1k3h","resurrection":"kje0yz.167hnrj.1024o51","heaven-hell-judgement":"1lgu5tm.1otfp1p.mlhco9","israel-and-the-church":"1bmdpfg.ttijfe.10liwtm","baptism":"w982ep.87z5rf.12zab9k","lords-supper":"1jgfm3y.ya0cc2.16wcgf0","church-leadership":"1294ecz.1tcfuy5.z5b64f","worship":"r25i3u.1u3zytv.1fhbphx","evangelism":"1jz1dn7.1nkaqqf.t5scnh","discipleship":"1oxv6kq.lgeqkc.4q8fze","church-unity":"fz7eaw.rdgkoe.1bnuxqn","prayer":"1k7x312.1blhxhy.spz7mj","holiness":"1aq74nx.c4izh0.m40jnx","forgiveness":"1g9lqz.17yga7u.160scph","marriage":"fdygo3.zdgjmj.1a8gm5n","parenting":"hm1s5u.wx6kqu.1rb3aaz","generosity":"yyi3kc.1a9p5ul.xuy31q","work":"bm4jyp.1oytu5v.q95ahb","rest-and-sabbath":"2frax.twa2uj.19pnt8q","anxiety":"1wj4v1w.10j48lw.1j696yx","suffering":"1bnlzgz.l4dgr5.ep933m","grief":"1t24142.11wcsrg.gzh2zy","doubt":"mnqhfe.1t22pbl.a1m3ez","reliability-of-the-bible":"4m2r3y.bnozn9.c9lzk"}

/**
 * Bring topics from the first starter set up to this one. Only the parts still
 * exactly as first supplied (summary, passages, notes) are replaced; anything
 * you changed stays yours. The result is the same on every device, so syncing
 * settles on it whichever device upgrades first.
 */
export function upgradeTopics(list: MinistryTopic[]): MinistryTopic[] {
  const next = new Map(SEED_TOPICS.map((t) => [t.id, t]))
  return list.map((t) => {
    const n = next.get(t.id)
    const was = FIRST_SET[t.id.replace(/^mt-/, '')]?.split('.')
    if (!n || !was) return t
    const summary = fp(t.summary) === was[0]
    const passages = fp(JSON.stringify(t.passages.map((p) => [p.ref, p.note]))) === was[1]
    const notes = fp(t.notes) === was[2]
    if (!summary && !passages && !notes) return t
    return {
      ...t,
      summary: summary ? n.summary : t.summary,
      passages: passages ? n.passages : t.passages,
      notes: notes ? n.notes : t.notes,
      updatedAt: t.updatedAt + 1,
    }
  })
}

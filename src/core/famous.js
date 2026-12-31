// Real arms, written as blazons from the historic descriptions. The drawings
// are Coatery's own. Small details that the grammar has no words for, such as
// the colour of a lion's tongue, are left out, and `note` says so when a larger
// one is missing.
//
// To add one: give it an id, a name, whose arms they are, and a blazon that
// readBlazon() accepts. test/famous.test.js checks every entry.
export const FAMOUS = {
  capet: {
    name: 'House of Capet',
    who: 'Kings of France',
    blazon: 'Azure semy of fleurs-de-lis Or',
    note: 'The old arms of France. Later kings reduced the scattered lilies to three.',
  },
  valois: {
    name: 'House of Valois',
    who: 'Counts of Valois',
    blazon: 'Azure semy of fleurs-de-lis Or, a bordure gules',
    note: 'A younger branch took the arms of France and added a red border to tell itself apart.',
  },
  bourbon: {
    name: 'House of Bourbon',
    who: 'Dukes of Bourbon',
    blazon: 'Azure semy of fleurs-de-lis Or, a bend gules',
    note: 'Another branch of the French royal family, marked by a red diagonal band.',
  },
  plantagenet: {
    name: 'House of Plantagenet',
    who: 'Kings of England',
    blazon: 'Gules, three lions passant guardant in pale Or',
    note: 'The three lions of England, used since Richard the Lionheart. Passant guardant means walking, with the face turned to you.',
  },
  tudor: {
    name: 'House of Tudor',
    who: 'Kings and queens of England',
    blazon:
      'Quarterly: 1st and 4th, Azure, three fleurs-de-lis Or; 2nd and 3rd, Gules, three lions passant guardant in pale Or',
    note: 'English kings claimed the throne of France, so the French lilies stand in the first quarter.',
  },
  normandy: {
    name: 'Normandy',
    who: 'Arms given to the dukes of Normandy',
    blazon: 'Gules, two lions passant guardant in pale Or',
    note: 'The same lions as England, but only two. The region still uses them.',
  },
  denmark: {
    name: 'Denmark',
    who: 'Kings of Denmark',
    blazon: 'Or semy of hearts gules, three lions passant in pale azure',
    note: 'The real lions wear crowns, and there are nine hearts set beside them.',
  },
  gwynedd: {
    name: 'Gwynedd',
    who: 'Princes of Gwynedd in Wales',
    blazon: 'Quarterly Or and gules, four lions passant guardant counterchanged',
    note: 'Counterchanged means each lion takes the colour of the quarter next to it.',
  },
  savoy: {
    name: 'House of Savoy',
    who: 'Counts and dukes of Savoy, later kings of Italy',
    blazon: 'Gules, a cross argent',
    note: 'One band shape and two tinctures. It can be recognised from across a field.',
  },
  hohenzollern: {
    name: 'House of Hohenzollern',
    who: 'Counts of Zollern, later kings of Prussia',
    blazon: 'Quarterly argent and sable',
    note: 'A divided field with nothing on it at all.',
  },
  aragon: {
    name: 'Crown of Aragon',
    who: 'Counts of Barcelona and kings of Aragon',
    blazon: 'Paly of nine Or and gules',
    note: 'Usually written as “Or, four pallets gules”. The Catalan flag still uses the same stripes, turned on their side.',
  },
  wittelsbach: {
    name: 'House of Wittelsbach',
    who: 'Dukes and kings of Bavaria',
    blazon: 'Fusily argent and azure',
    note: 'The real lozenges lean to one side. These stand upright.',
  },
  habsburg: {
    name: 'House of Habsburg',
    who: 'Counts of Habsburg',
    blazon: 'Or, a lion rampant gules',
    note: 'The first Habsburg arms, long before the double-headed eagle of the empire.',
  },
  austria: {
    name: 'Austria',
    who: 'Dukes and archdukes of Austria',
    blazon: 'Gules, a fess argent',
    note: 'The red and white bands of the Austrian flag come from this shield.',
  },
  luxembourg: {
    name: 'House of Luxembourg',
    who: 'Counts and dukes of Luxembourg',
    blazon: 'Barry of ten argent and azure, a lion rampant gules',
    note: 'The lion wears a gold crown in the full version.',
  },
  castile: {
    name: 'Castile and León',
    who: 'Kings of Castile and León',
    blazon: 'Quarterly: 1st and 4th, Gules, a castle Or; 2nd and 3rd, Argent, a lion rampant purpure',
    note: 'A castle for Castile and a lion for León: a pun in pictures, and an early use of quarters to join two kingdoms.',
  },
  stuart: {
    name: 'Scotland',
    who: 'Kings of Scots, among them the House of Stuart',
    blazon: 'Or, a lion rampant gules, a tressure gules',
    note: 'The real inner border is double and set with fleurs-de-lis.',
  },
  oldenburg: {
    name: 'House of Oldenburg',
    who: 'Counts of Oldenburg, later kings of Denmark',
    blazon: 'Or, two bars gules',
    note: 'Two narrow bands in place of one wide one.',
  },
  jagiellon: {
    name: 'House of Jagiellon',
    who: 'Kings of Poland and grand dukes of Lithuania',
    blazon: 'Azure, a cross of Lorraine Or',
    note: 'A gold cross with two bars, often called the double cross.',
  },
  poland: {
    name: 'Poland',
    who: 'Kings of Poland',
    blazon: 'Gules, an eagle displayed argent',
    note: 'The eagle usually wears a gold crown.',
  },
  bonaparte: {
    name: 'House of Bonaparte',
    who: 'Napoleon, emperor of the French',
    blazon: 'Azure, an eagle displayed Or',
    note: 'The real eagle is Roman in style and stands on a thunderbolt.',
  },
  sweden: {
    name: 'Three Crowns of Sweden',
    who: 'Kings of Sweden',
    blazon: 'Azure, three crowns Or',
    note: 'Three symbols on a shield are set two above one, unless the blazon says otherwise.',
  },
  ireland: {
    name: 'Ireland',
    who: 'The kingdom, and now the state, of Ireland',
    blazon: 'Azure, a harp Or',
    note: 'The strings are silver in the full version.',
  },
  scots: {
    name: 'Cross of Saint Andrew',
    who: 'Scotland',
    blazon: 'Azure, a saltire argent',
    note: 'The diagonal cross that is also the Scottish flag.',
  },
  george: {
    name: 'Cross of Saint George',
    who: 'England and Genoa, among others',
    blazon: 'Argent, a cross gules',
    note: 'Many cities and orders have used this same shield.',
  },
  brittany: {
    name: 'Brittany',
    who: 'Dukes of Brittany',
    blazon: 'Ermine',
    note: 'The shortest blazon there is. The whole shield is one fur.',
  },
  scrope: {
    name: 'Scrope of Bolton',
    who: 'An English baronial family',
    blazon: 'Azure, a bend Or',
    note: 'Two families claimed these arms. The case ran for years in the 1380s, with hundreds of witnesses, and Scrope won.',
  },
  warenne: {
    name: 'Warenne',
    who: 'Earls of Surrey',
    blazon: 'Chequy Or and azure',
    note: 'One of the oldest patterned shields in England.',
  },
  warwick: {
    name: 'Beauchamp',
    who: 'Earls of Warwick',
    blazon: 'Gules, a fess Or between six crosses crosslet Or',
    note: 'A band with smaller symbols set evenly around it.',
  },
  neville: {
    name: 'Neville',
    who: 'Earls of Westmorland and Warwick',
    blazon: 'Gules, a saltire argent',
    note: 'The family of Warwick the Kingmaker.',
  },
  stafford: {
    name: 'Stafford',
    who: 'Earls of Stafford and dukes of Buckingham',
    blazon: 'Or, a chevron gules',
    note: 'The chevron is shaped like the gable of a roof.',
  },
  ufford: {
    name: 'Ufford',
    who: 'Earls of Suffolk',
    blazon: 'Sable, a cross engrailed Or',
    note: 'An ordinary cross, made different by its scalloped edge.',
  },
  blount: {
    name: 'Blount',
    who: 'An English knightly family',
    blazon: 'Barry nebuly of six Or and sable',
    note: 'Nebuly means like clouds.',
  },
  douglas: {
    name: 'Douglas',
    who: 'Earls of Douglas',
    blazon: 'Argent, a heart gules, a chief azure charged with three mullets argent',
    note: 'The heart recalls Sir James Douglas, who carried the heart of King Robert the Bruce on crusade.',
  },
  percy: {
    name: 'Percy',
    who: 'Earls of Northumberland',
    blazon: 'Or, a lion rampant azure',
    note: 'The same lion as Habsburg, in blue. Colour alone is enough to make arms different.',
  },
  charlemagne: {
    name: 'Charlemagne',
    who: 'Arms invented for him centuries later',
    blazon: 'Impaled: dexter, Or, an eagle displayed sable; sinister, Azure semy of fleurs-de-lis Or',
    note: 'Heraldry began long after he died. Later artists joined the empire’s eagle to the lilies of France. The eagle is properly cut in half.',
  },
};

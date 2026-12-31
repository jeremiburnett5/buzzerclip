// The sports on the public site: what each page says, and which versions of the sport exist.
// Only basketball is live. What automatic clipping can do is decided in sports.ts, not here.

export const SIDES = [["girls", "Girls'"], ["boys", "Boys'"], ["coed", "Co-ed"]] as const;
export type Side = (typeof SIDES)[number][0];
export const isSide = (v: unknown): v is Side => SIDES.some(([id]) => id === v);
export const WHO = [["parent", "Parent"], ["player", "Player"], ["coach", "Coach"]] as const;
export const isWho = (v: unknown): v is (typeof WHO)[number][0] => WHO.some(([id]) => id === v);

type Version = { text: string; film: readonly string[] };
export type SportPage = {
  slug: string; name: string; live?: true;
  /** Where kids play it outside school. */
  clubs: string;
  photo: readonly [name: string, alt: string, at?: string];
  sides: Partial<Record<Side, Version>>;
};

const both = (film: readonly string[], girls: string, boys: string) => ({ girls: { text: girls, film }, boys: { text: boys, film } });
const CROWD = ["women-cheering-in-stadium", "Two fans laughing and cheering in a stadium"] as const;
const PHONE = ["teen-athletes-looking-at-phone", "Two athletes in uniform looking at a phone together"] as const;
const LAPTOP = ["teen-girls-using-laptop", "Two teenagers looking at a laptop outdoors"] as const;
const FRIENDS = ["soccer-friends-happy-embrace", "Two friends smiling with their arms around each other", "50% 25%"] as const;

export const SPORT_PAGES: readonly SportPage[] = [
  { slug: "basketball", name: "Basketball", live: true, clubs: "AAU, club and travel teams", photo: ["teen-girl-basketball-with-spectators", "A player driving with the ball while a crowd watches", "60% 40%"],
    sides: both(["Shots, drives and finishes", "Passes that create a basket", "Stops, steals and blocks", "Effort when the ball is somewhere else"],
      "She runs the floor, takes the charge and hits the big shot. Send the full game and get back a reel that shows it, plus a college list built from women's programs.",
      "He guards their best player and still gets his own. Send the full game and get back a reel that shows it, plus a college list built from men's programs.") },
  { slug: "football", name: "Football", clubs: "club, 7-on-7 and travel teams", photo: ["high-school-football-game", "A high school football team lined up at the snap", "50% 62%"],
    sides: { boys: { text: "Every snap is a chance to show who you are, on the line, in space or under the lights. If you're a girl on the roster, this page is for you too.", film: ["Best plays first, position clear", "Footwork and first step", "Finishing blocks and tackles", "Special teams effort"] } } },
  { slug: "flag-football", name: "Flag Football", clubs: "club, league and travel teams", photo: ["youth-flag-football-with-spectators", "A flag football play with fans on the sideline"],
    sides: both(["Routes and separation", "Throws on the move", "Flag pulls in open space", "Reads before the snap"],
      "Girls' flag is growing fast in high schools. The athletes building it deserve film as serious as the way they play.",
      "Speed, routes and flag pulls in open space. Boys' flag players put in the work, and they deserve to be seen.") },
  { slug: "soccer", name: "Soccer", clubs: "club, academy and travel teams", photo: ["teen-girls-soccer-team-hugging", "Soccer teammates hugging after a win", "50% 40%"],
    sides: both(["First touch under pressure", "Runs off the ball", "Winning it back", "Goals, saves and the pass before the goal"],
      "A whole game of work can come down to one touch. She made it. Now make sure a college coach gets to see it.",
      "A whole game of work can come down to one touch. He made it. Now make sure a college coach gets to see it.") },
  { slug: "volleyball", name: "Volleyball", clubs: "club and travel teams", photo: ["girls-volleyball-player-spiking", "A player in the air about to spike the ball", "50% 25%"],
    sides: both(["Approach and arm swing", "Serve receive", "Blocks and transition", "Digs that keep the point alive"],
      "Kills get the noise. Passing, blocking and serve receive win matches. She does the work, so show all of it.",
      "Boys' volleyball athletes play above the net and often get overlooked. Your film shouldn't be.") },
  { slug: "beach-volleyball", name: "Beach Volleyball", clubs: "club and tournament pairs", photo: CROWD,
    sides: both(["Serving and serve receive", "Setting in wind and sun", "Court coverage as a pair", "Shots, not only power"],
      "Two players, no subs and nowhere to hide. If she can do it all on sand, coaches should see it.",
      "Two players, no subs and nowhere to hide. If he can do it all on sand, coaches should see it.") },
  { slug: "baseball", name: "Baseball", clubs: "travel, club and Legion teams", photo: ["high-school-baseball-pitcher", "A pitcher throwing under a bright blue sky", "50% 45%"],
    sides: { boys: { text: "One swing, one pitch, one throw from the hole. You've done it a thousand times when nobody was filming. If you're a girl who plays baseball, this page is for you too.", film: ["Swings from the side and behind", "Pitching from the stretch and windup", "Glove work and arm strength", "Baserunning"] } } },
  { slug: "softball", name: "Softball", clubs: "travel and club teams", photo: ["girls-softball-teammates-talking", "Softball teammates talking on the mound", "50% 35%"],
    sides: { girls: { text: "She plays five games in a weekend and knows every pitch. Coaches can't be at every field. Her film can be.", film: ["Swings from the side and behind", "Pitching: spin, speed and location", "Glove to throw, start to finish", "Baserunning"] } } },
  { slug: "lacrosse", name: "Lacrosse", clubs: "club and travel teams", photo: ["youth-lacrosse-game", "Lacrosse players fighting for the ball in front of the goal"],
    sides: {
      girls: { text: "Girls' lacrosse is its own game: draw controls, tight stick work and free-position shots, with far less contact allowed. Your film should be judged on that game, not the boys' one.", film: ["Draw controls", "Free-position shots", "Footwork on defense", "Rides, clears and transition"] },
      boys: { text: "Boys' lacrosse is its own game: face-offs, body checks, long poles and man-up offense. Your film should show how you play it at full speed.", film: ["Face-offs and ground balls", "Dodges and shots on the run", "Defense, on ball and off", "Rides, clears and transition"] } } },
  { slug: "field-hockey", name: "Field Hockey", clubs: "club and travel teams", photo: ["girls-field-hockey-celebrating", "Field hockey teammates jumping together after a win"],
    sides: both(["Receiving on the move", "Tackles and recoveries", "Penalty corners", "Passing under pressure"],
      "Low stance, fast hands, sixty minutes of running. She has earned more than a line in the box score.",
      "Most U.S. high school teams are girls' teams, and boys often play through clubs. You belong here too.") },
  { slug: "ice-hockey", name: "Ice Hockey", clubs: "club, travel and junior teams", photo: CROWD,
    sides: {
      girls: { text: "Skating, vision and quick hands decide the girls' game, where body checking isn't allowed. She has all three. Show it.", film: ["Skating and edges", "Puck battles", "Passing and vision", "Shifts from start to finish"] },
      boys: { text: "Speed, hands and hard minutes along the boards. Coaches want whole shifts, not only goals. Give them both.", film: ["Skating and edges", "Clean checks and puck battles", "Passing and vision", "Shifts from start to finish"] } } },
  { slug: "wrestling", name: "Wrestling", clubs: "wrestling clubs and travel teams", photo: FRIENDS,
    sides: {
      girls: { text: "Girls' wrestling is growing fast, and women's college teams wrestle freestyle. She put in the mat time. Now put her in front of coaches.", film: ["Takedowns and finishes", "Hand fighting", "Defense and scrambles", "Full matches against good opponents"] },
      boys: { text: "Six minutes, no teammates and no excuses. You drilled that shot a thousand times. Now put it in front of coaches.", film: ["Takedowns and finishes", "Escapes and top control", "Hand fighting", "Full matches against good opponents"] } } },
  { slug: "track-and-field", name: "Track & Field", clubs: "track clubs and AAU teams", photo: ["teen-girl-track-training", "A runner training through cones on a track"],
    sides: both(["Starts and finishes", "Form over the full race", "Jumps and throws from the side", "Marks, wind and meet listed"],
      "The clock tells a coach how fast she is. Film shows how she got there, and how much more there is.",
      "The clock tells a coach how fast he is. Film shows how he got there, and how much more there is.") },
  { slug: "cross-country", name: "Cross Country", clubs: "running clubs", photo: ["young-male-athlete-running-track", "A runner in full stride", "50% 30%"],
    sides: both(["Form late in the race", "Hills and passing", "The final kick", "Times, courses and splits listed"],
      "The miles before school. The last hill when everyone else is fading. She did that, and it counts.",
      "The miles before school. The last hill when everyone else is fading. He did that, and it counts.") },
  { slug: "swimming-and-diving", name: "Swimming & Diving", clubs: "swim and dive clubs", photo: LAPTOP,
    sides: both(["Starts, turns and underwaters", "Stroke from the side", "Dives with the list and scores", "Best times and meets listed"],
      "Two practices a day for a tenth of a second. That kind of work deserves to be seen.",
      "Two practices a day for a tenth of a second. That kind of work deserves to be seen.") },
  { slug: "water-polo", name: "Water Polo", clubs: "club teams", photo: FRIENDS,
    sides: both(["Shots and fakes", "Work at center", "Counterattack swimming", "Goalkeeping and blocks"],
      "She treads water all game with a defender on her back, then scores. Coaches should see that.",
      "He treads water all game with a defender on his back, then scores. Coaches should see that.") },
  { slug: "tennis", name: "Tennis", clubs: "clubs, academies and tournaments", photo: PHONE,
    sides: both(["Serve and return", "Full points, not only winners", "Movement and recovery", "Doubles at the net"],
      "Out there she solves every problem alone. Let coaches see how she competes, point after point.",
      "Out there he solves every problem alone. Let coaches see how he competes, point after point.") },
  { slug: "golf", name: "Golf", clubs: "junior tours and clubs", photo: PHONE,
    sides: both(["Swing, face on and down the line", "Short game", "Putting", "Scores, courses and yardages listed"],
      "Scores open the door. Her swing, short game and calm under pressure tell the rest.",
      "Scores open the door. His swing, short game and calm under pressure tell the rest.") },
  { slug: "gymnastics", name: "Gymnastics", clubs: "club gyms", photo: LAPTOP,
    sides: {
      girls: { text: "Vault, bars, beam and floor. She has fallen a hundred times to stick it once. Show the one that stuck.", film: ["Full routines", "Vault, bars, beam and floor", "Landings", "Skills and scores listed"] },
      boys: { text: "Floor, pommel horse, rings, vault, parallel bars and high bar. Six events, years of work. Put it on film.", film: ["Full routines", "All six events you compete", "Landings", "Skills and scores listed"] } } },
  { slug: "cheer", name: "Cheer", clubs: "all-star and club teams", photo: ["cheerleading-coach-talking-with-athlete", "A coach talking with a young cheerleader at practice"],
    sides: { ...both(["Tumbling, standing and running", "Stunts, with your position clear", "Jumps", "Game day and full routines"],
      "She flies, bases, tumbles and leads the whole crowd. Cheer is a sport, and she's an athlete.",
      "He bases, tumbles and leads the whole crowd. Cheer is a sport, and he's an athlete."),
      coed: { text: "Co-ed teams throw some of the biggest stunts in cheer. Everyone on that mat deserves to be seen.", film: ["Partner stunts and pyramids", "Tumbling, standing and running", "Jumps", "Game day and full routines"] } } },
  { slug: "dance", name: "Dance", clubs: "studios and competition teams", photo: ["teen-boys-basketball-friends-handshake", "Two friends shaking hands after practice"],
    sides: { ...both(["Technique: turns and leaps", "Full performances", "Range across styles", "Picking up choreography"],
      "Hours in the studio for two minutes on the floor. She made it look easy. Make sure the right people see it.",
      "Hours in the studio for two minutes on the floor. He made it look easy. Make sure the right people see it."),
      coed: { text: "Hours in the studio for two minutes on the floor, moving as one. The whole team deserves to be seen.", film: ["Full performances", "Partner work and lifts", "Range across styles", "Technique: turns and leaps"] } } },
  { slug: "bowling", name: "Bowling", clubs: "youth leagues and clubs", photo: CROWD,
    sides: both(["Approach and release", "Spare shooting", "Adjusting to the lanes", "Averages and tournaments listed"],
      "Repeating a perfect shot under pressure is a skill, and she has it. Let coaches see it.",
      "Repeating a perfect shot under pressure is a skill, and he has it. Let coaches see it.") },
  { slug: "rugby", name: "Rugby", clubs: "club, sevens and travel teams", photo: FRIENDS,
    sides: both(["Tackling technique", "Carries and offloads", "Work at the breakdown", "Kicking, sevens and fifteens"],
      "Same ball, same laws, same collisions. She never backs down, and coaches should know it.",
      "Carries, tackles and getting back up, all game long. Coaches should see every bit of it.") },
  { slug: "badminton", name: "Badminton", clubs: "clubs and tournaments", photo: LAPTOP,
    sides: both(["Footwork and recovery", "Smashes and drops", "Full rallies", "Singles, doubles and mixed"],
      "Faster hands than most people in the gym realize. Show them what a real rally looks like.",
      "Faster hands than most people in the gym realize. Show them what a real rally looks like.") },
  { slug: "unified-sports", name: "Unified Sports", clubs: "school, club and community teams", photo: CROWD,
    sides: { coed: { text: "Unified teams bring athletes with and without intellectual disabilities together on one side. Same effort, same jersey, same right to a highlight reel.", film: ["Plays every athlete is proud of", "Teamwork", "Big moments and the bench going wild", "The whole team, by name"] } } },
];

export const sportPage = (slug: unknown) => SPORT_PAGES.find((s) => s.slug === slug);
export const sidesOf = (s: SportPage) => SIDES.filter(([id]) => s.sides[id]);

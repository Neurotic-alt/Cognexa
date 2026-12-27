export const texts = {
  P1:["Physics","University Physics Vol. 1","university-physics-volume-1"],
  P2:["Physics","University Physics Vol. 2","university-physics-volume-2"],
  C:["Chemistry","Chemistry 2e","chemistry-2e"],
  B:["Biology","Biology 2e","biology-2e"],
  M:["Maths","Algebra and Trigonometry 2e","algebra-and-trigonometry-2e"]
} as const;
export const entries:ReadonlyArray<readonly [string,string,keyof typeof texts]> = [
  ["Kinetic energy","KE = ½mv². Use mass in kg and speed in m/s for energy in joules at nonrelativistic speeds.","P1"],
  ["Newton's second law","F_net = ma for constant mass in an inertial frame. A net force of 1 N accelerates 1 kg by 1 m/s².","P1"],
  ["Ohm's law","V = IR for an ohmic resistor under constant physical conditions. Use volts, amperes and ohms.","P2"],
  ["Momentum","p = mv in classical mechanics. Momentum points along velocity and has units kg·m/s.","P1"],
  ["Density","ρ = m/V. Divide mass by volume for average density.","P1"],
  ["Molarity","M = n/V. Divide moles of solute by litres of solution for mol/L.","C"],
  ["Ideal gas law","PV = nRT. Use absolute pressure and kelvin. For Pa and m³, R ≈ 8.314 J/(mol·K).","C"],
  ["Quadratic formula","For ax² + bx + c = 0 with a ≠ 0, x = (−b ± √(b² − 4ac))/(2a). A negative discriminant gives no real roots.","M"],
  ["Pythagorean theorem","For a right triangle with hypotenuse c, a² + b² = c².","M"],
  ["Photosynthesis","Simplified net equation for oxygenic photosynthesis: 6CO₂ + 6H₂O + light energy → C₆H₁₂O₆ + 6O₂. Released oxygen comes from water.","B"],
  ["Centre of mass","For two point masses on a line, x = (m₁x₁ + m₂x₂)/(m₁ + m₂). Choose a common origin first. The centre lies nearer the larger mass.","P1"],
  ["Torque","τ = r × F. Its magnitude is rF sin θ where θ is the angle between r and F. A force directed through the pivot gives zero torque.","P1"],
  ["Work and energy","Net work changes kinetic energy. For a constant force, W = Fd cos θ, with θ measured from the displacement.","P1"],
  ["Impulse","Impulse is the integral of net force over time. For a constant net force, Δp = FΔt. Direction matters.","P1"],
  ["Projectile range","At equal launch and landing heights without drag, R = u² sin(2θ)/g. The maximum for fixed u occurs at 45°.","P1"],
  ["Simple harmonic motion","a = −ω²x and ω = 2π/T. At an endpoint speed vanishes and the acceleration magnitude reaches ω²A.","P1"],
  ["Apparent weight","With upward positive, a horizontal scale reads N = m(g + a) while contact is maintained. Downward acceleration decreases the reading.","P1"],
  ["Electric field","E = F/q for a test charge. In electrostatics E = −∇V. A spatially constant potential gives zero field within that region.","P2"],
  ["Electric power","P = VI. For an ohmic resistor, P = I²R = V²/R. Energy at constant power is Pt. Convert minutes to seconds for joules.","P2"],
  ["Parallel resistors","All branches have the same voltage. Add 1/R for each branch to obtain 1/Rₑq. For finite positive resistors the result is below the smallest branch resistance.","P2"],
  ["Series resistors","The same current passes through resistors in series. Rₑq = R₁ + R₂ + … . The individual voltage drops add up to the supply voltage.","P2"],
  ["Radiant energy","Under uniform, constant irradiance I at normal incidence, incident energy = IAt. One square centimetre equals 10⁻⁴ m².","P2"],
  ["Faraday's law of electrolysis","At full current efficiency, Q = It = nzF. Here n is moles of product and z is the electron count per formula unit. F ≈ 96485 C/mol.","C"],
  ["Dilution","For unchanged solute amount, C₁V₁ = C₂V₂. V₂ is the final solution volume, which can differ from the volume of solvent added.","C"],
  ["Molar mass","M = m/n. To get moles, divide grams by g/mol. For a compound, sum atomic masses with their subscripts as multipliers.","C"],
  ["Expansion work","At constant external pressure, work on the system is −PₑₓₜΔV. Expansion has a negative sign under this convention.","C"],
  ["Atomic number","The proton count identifies the element. Subtract it from the mass number to obtain the neutron count.","C"],
  ["Arithmetic progression","aₙ = a + (n − 1)d. The first n terms sum to n(a + aₙ)/2. Check that consecutive differences match.","M"],
  ["Geometric progression","aₙ = arⁿ⁻¹. For r ≠ 1 the finite sum is a(1 − rⁿ)/(1 − r). When r = 1 the sum is na.","M"],
  ["Inclusion-exclusion","For two finite sets, |A ∪ B| = |A| + |B| − |A ∩ B|. Subtract the overlap once to avoid counting it twice.","M"],
  ["Osmosis","Water moves across a selectively permeable membrane toward lower water potential. At equal pressure, more nonpenetrating solute usually lowers water potential.","B"],
  ["Cellular respiration","In eukaryotes glycolysis occurs in the cytosol. The citric acid cycle runs mainly in the mitochondrial matrix and the electron transport chain is in the inner membrane.","B"],
  ["Mitosis","Replicated chromosomes separate into two nuclei, normally preserving chromosome number. DNA replication takes place before mitosis.","B"],
  ["Meiosis","Homologous chromosomes separate in meiosis I and sister chromatids in meiosis II. One round of DNA replication precedes the two divisions.","B"],
  ["Ecosystem energy flow","Producers convert external energy into chemical energy. Each trophic transfer loses usable energy, while matter can cycle through the ecosystem.","B"]
];
export const formulas=entries.map(([title,detail])=>[title,detail] as const);
const norm=(s:string)=>s.toLowerCase().replace(/’/g,"'").replace(/center of mass/g,"centre of mass");
export function searchLibrary(term:string){
  const words=norm(term).trim().split(/\s+/);
  return entries.filter(([name,note,key])=>{
    const full=norm(texts[key][0]+" "+name+" "+note);
    return words.every(w=>full.includes(w));
  });
}
export function reference(q:string){
  const topic=" "+norm(q).replace(/[^a-z0-9'\-]+/g," ")+" ";
  return formulas.find(([title])=>topic.includes(" "+norm(title)+" "));
}

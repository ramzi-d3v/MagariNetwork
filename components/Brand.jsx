function Brand() {
  const brands = [
    { name: "Tesla", src: "/tesla.svg" },
    { name: "Rolls-Royce", src: "/rolls-royce-svgrepo-com.svg" },
    { name: "Mercedes-Benz", src: "/mercedes-benz-svgrepo-com.svg" },
    { name: "Volkswagen", src: "/volkswagen-svgrepo-com.svg" },
    { name: "BMW", src: "/bmw-svgrepo-com.svg" },
    { name: "Land Rover", src: "/land-rover-svgrepo-com.svg" },
    { name: "Mitsubishi", src: "/mitsubishi-svgrepo-com.svg" },
    { name: "Chevrolet", src: "/chevrolet-svgrepo-com.svg" },
    { name: "Ford", src: "/ford.svg" },
    { name: "Audi", src: "/audi-svgrepo-com.svg" },
    { name: "Toyota", src: "/toyota.webp" },
  ];

  return (
    <>
      <style>{`
        @keyframes brand-marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .brand-marquee-track {
          width: max-content;
          animation: brand-marquee 32s linear infinite;
        }
        .brand-marquee-track:hover {
          animation-play-state: paused;
        }
        @media (prefers-reduced-motion: reduce) {
          .brand-marquee-track {
            animation: none;
          }
        }
      `}</style>

      <div className="relative overflow-hidden w-full bg-white py-4 px-2">
        <div className="pointer-events-none absolute left-0 top-0 z-10 h-full w-12 bg-gradient-to-r from-white to-transparent sm:w-24" />
        <div className="pointer-events-none absolute right-0 top-0 z-10 h-full w-12 bg-gradient-to-l from-white to-transparent sm:w-24" />

        <div className="brand-marquee-track flex opacity-60">
          {[0, 1].map((set) => (
            <div
              key={set}
              aria-hidden={set === 1}
              className="flex shrink-0 items-center gap-8 pr-8 sm:gap-10 sm:pr-10"
            >
              {brands.map((brand) => (
                <div key={`${set}-${brand.name}`} className="flex h-12 w-20 shrink-0 items-center justify-center sm:h-14 sm:w-24">
                  <img
                    src={brand.src}
                    alt={set === 0 ? brand.name : ""}
                    className="max-h-10 max-w-16 object-contain sm:max-h-12 sm:max-w-20"
                  />
                </div>
              ))}
            </div>
          ))}
        </div>


        <p className="text-center font-semibold mt-7 text-gray-600">Explore our available fleet</p>

      </div>
    </>
  );
}

export default Brand;

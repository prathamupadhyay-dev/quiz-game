import React, { useState, useRef, useEffect } from 'react';
import { Check, Filter, ChevronDown, ChevronRight } from 'lucide-react';

/* -------------------------------------------------------------
   DYNAMIC MINIMALIST MONOCHROME CHARACTER GALLERY
------------------------------------------------------------- */
export default function WardrobeDrawer({
  config = {},
  onChange,
  categories = [],
  characters = []
}) {
  const [selectedAnime, setSelectedAnime] = useState('all');
  const [selectedGender, setSelectedGender] = useState('all');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isAnimeSubmenuOpen, setIsAnimeSubmenuOpen] = useState(false);

  const filterRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (filterRef.current && !filterRef.current.contains(e.target)) {
        setIsFilterOpen(false);
        setIsAnimeSubmenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredChars = characters.filter((char) => {
    const matchesAnime =
      selectedAnime === 'all' ||
      char.animeId === selectedAnime ||
      (char.categoryId && (char.categoryId === selectedAnime || char.categoryId._id === selectedAnime));
    const matchesGender = selectedGender === 'all' || char.gender === selectedGender;
    return matchesAnime && matchesGender;
  });

  const handleSelectCharacter = (charId) => {
    onChange({
      ...config,
      presetOutfit: charId
    });
  };

  const activeAnimeObj = categories.find((c) => c.slug === selectedAnime || c._id === selectedAnime);

  return (
    <div className="w-full flex flex-col gap-2.5 min-w-0 select-none">
      {/* Minimal Filter Row */}
      <div className="flex items-center justify-between px-1 relative">
        <span className="text-xs text-neutral-400 font-mono">
          {filteredChars.length} characters
        </span>

        <div className="relative" ref={filterRef}>
          <button
            type="button"
            onClick={() => {
              setIsFilterOpen((prev) => !prev);
              setIsAnimeSubmenuOpen(false);
            }}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-semibold transition-all cursor-pointer backdrop-blur-xl ${
              selectedAnime !== 'all' || selectedGender !== 'all'
                ? 'bg-white/15 border-white/40 text-white'
                : 'bg-transparent hover:bg-white/[0.08] border-white/20 text-neutral-200'
            }`}
          >
            <Filter size={12} />
            <span>Filter</span>
            {(selectedAnime !== 'all' || selectedGender !== 'all') && (
              <span className="w-1.5 h-1.5 rounded-full bg-white" />
            )}
            <ChevronDown
              size={12}
              className={`transition-transform duration-200 text-neutral-400 ${isFilterOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {isFilterOpen && (
            <div className="absolute right-0 top-full mt-2 w-48 bg-[#0D0D10]/95 border border-white/20 rounded-2xl p-2 shadow-2xl z-50 flex flex-col gap-2 backdrop-blur-3xl animate-in fade-in zoom-in-95 duration-100">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsAnimeSubmenuOpen((prev) => !prev)}
                  className="w-full px-2.5 py-2 rounded-xl text-xs font-bold text-left transition-all cursor-pointer flex items-center justify-between hover:bg-white/10 text-white group"
                >
                  <div className="flex flex-col">
                    <span className="text-[10px] text-neutral-400 font-medium">Category</span>
                    <span className="text-white font-bold truncate max-w-[110px]">
                      {selectedAnime === 'all' ? 'All' : activeAnimeObj?.name || selectedAnime}
                    </span>
                  </div>
                  <ChevronRight size={14} className="text-neutral-400 group-hover:text-white transition-colors" />
                </button>

                {isAnimeSubmenuOpen && (
                  <div className="absolute left-full top-0 ml-2 w-48 bg-[#0D0D10]/95 border border-white/20 rounded-2xl p-1.5 shadow-2xl z-50 flex flex-col gap-1 backdrop-blur-3xl animate-in fade-in zoom-in-95 duration-100">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAnime('all');
                        setIsAnimeSubmenuOpen(false);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold text-left transition-all cursor-pointer flex items-center justify-between ${
                        selectedAnime === 'all' ? 'bg-white text-black' : 'text-neutral-300 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      <span>All</span>
                      {selectedAnime === 'all' && <Check size={12} />}
                    </button>

                    {categories.map((cat) => {
                      const isCatActive = selectedAnime === cat.slug || selectedAnime === cat._id;
                      return (
                        <button
                          key={cat._id || cat.slug}
                          type="button"
                          onClick={() => {
                            setSelectedAnime(cat.slug || cat._id);
                            setIsAnimeSubmenuOpen(false);
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold text-left transition-all cursor-pointer flex items-center justify-between ${
                            isCatActive ? 'bg-white text-black' : 'text-neutral-300 hover:text-white hover:bg-white/10'
                          }`}
                        >
                          <span className="truncate">{cat.name}</span>
                          {isCatActive && <Check size={12} />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="pt-1.5 border-t border-white/10 flex flex-col gap-1.5">
                <span className="text-[10px] text-neutral-400 font-medium px-2">Gender</span>
                <div className="grid grid-cols-3 gap-1 p-0.5 bg-white/[0.04] rounded-xl border border-white/10">
                  {['all', 'male', 'female'].map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setSelectedGender(g)}
                      className={`py-1 rounded-lg text-[11px] font-bold capitalize transition-all cursor-pointer text-center ${
                        selectedGender === g
                          ? 'bg-white text-black'
                          : 'text-neutral-400 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      {g === 'all' ? 'All' : g}
                    </button>
                  ))}
                </div>
              </div>

              {(selectedAnime !== 'all' || selectedGender !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAnime('all');
                    setSelectedGender('all');
                    setIsAnimeSubmenuOpen(false);
                  }}
                  className="text-[11px] text-neutral-300 hover:text-white font-bold text-center py-1 cursor-pointer transition-colors border-t border-white/10 pt-1.5"
                >
                  Reset Filters
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Compact Responsive Grid (Zero outer scroll on phone) */}
      <div className="grid grid-cols-3 sm:grid-cols-3 gap-2.5 overflow-y-auto max-h-[28dvh] md:max-h-[340px] p-1 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        {filteredChars.map((char) => {
          const charKey = char.characterId || char.id;
          const isEquipped = (config.presetOutfit || 'naruto') === charKey;
          return (
            <button
              key={charKey}
              type="button"
              onClick={() => handleSelectCharacter(charKey)}
              className={`p-2.5 sm:p-3 rounded-2xl text-left flex flex-col items-center gap-2 transition-all cursor-pointer relative group backdrop-blur-xl ${
                isEquipped
                  ? 'bg-white/[0.12] border-2 border-white scale-[1.02]'
                  : 'bg-white/[0.03] hover:bg-white/[0.08] border border-white/15 hover:border-white/30'
              }`}
            >
              <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-xl bg-black/40 p-1 flex items-center justify-center overflow-hidden">
                {char.svg ? (
                  <div
                    className="w-full h-full flex items-center justify-center select-none pointer-events-none filter drop-shadow group-hover:scale-105 transition-transform [&>svg]:w-full [&>svg]:h-full [&>svg]:object-contain"
                    dangerouslySetInnerHTML={{ __html: char.svg }}
                  />
                ) : (
                  <img
                    src={char.image || `/avatars/${charKey}.png`}
                    alt={char.name}
                    className="w-full h-full object-contain filter drop-shadow select-none group-hover:scale-105 transition-transform"
                  />
                )}
              </div>

              <div className="w-full text-center truncate">
                <span className="text-[11px] sm:text-xs font-bold text-white truncate block">
                  {char.name}
                </span>
              </div>

              {isEquipped && (
                <div className="absolute top-2 right-2 w-4 h-4 rounded-full bg-white flex items-center justify-center shadow">
                  <Check size={10} className="text-black stroke-[3]" />
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

import { memo, useMemo } from 'react'
import { recipeOf } from '../utils/catalog.js'
import { plateUrl } from './plateImage.js'

/** L'assiette d'un plat vue de dessus, dessinée à partir de ses ingrédients. */
export default memo(function Plate({ recipeId, layers = recipeOf(recipeId).plate, className = '' }) {
  // Une assiette affichée garde son image, même si une photo la remplace entre-temps.
  const src = useMemo(() => plateUrl(recipeId, layers), [recipeId, layers])
  return (
    <img
      src={src}
      alt=""
      width={416}
      height={416}
      decoding="async"
      draggable={false}
      className={`pointer-events-none block aspect-square h-auto select-none ${className}`}
    />
  )
})

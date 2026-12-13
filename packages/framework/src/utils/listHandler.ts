// Le T c'est un parametre générique comme ça on peut passer n'importe qu'elle type
export function addToList<T>(list: T[], value: T): T[] {
    return list.includes(value) ? list : [...list, value];
}

export function removeFromList<T>(list: T[], value: T): T[] {
    return list.filter((element) => element !== value);
}

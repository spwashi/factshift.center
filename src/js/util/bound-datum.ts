// A d3 data join keeps each element's datum on the element itself, as
// `__data__`; `select(element).datum()` reads the same property. Code that
// finds a group by a DOM query (a click target, the groups under a finger, a
// sweep over g.region-group) reads the datum here, so the canvas leans on that
// property in one named place and a module can read a datum without d3.

/** The datum a d3 join bound to `element`, or undefined when there is none. */
export function boundDatum<T>(element: Element | null | undefined): T | undefined {
  return (element as (Element & { __data__?: T }) | null | undefined)?.__data__;
}

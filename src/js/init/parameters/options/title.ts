export function title(searchParameters: URLSearchParams) {
  const titleValue = searchParameters.get('title');
  if (titleValue !== null) {
    document.title = titleValue;
    const heading = document.querySelector('h1');
    if (heading) {
      heading.innerText = titleValue;
    }
  }
  return ['title', document.title];
}

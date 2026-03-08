import { notifySpwashiDataIndexChange } from "../../spwashi/navigation";

const dataindexPrefix = 'spwashi-datum-';

export function getDataIndexForNumber(index: number): string {
  return dataindexPrefix + (index % 13);
}

export function setDocumentDataIndex(index: string | number): string {
  const resolvedIndex = typeof index === 'number'
    ? getDataIndexForNumber(index)
    : index;
  document.body.dataset.dataindex = resolvedIndex;
  notifySpwashiDataIndexChange(resolvedIndex);

  return resolvedIndex;
}

export function getDocumentDataIndex(): number {
  const resolvedIndex = document.body.dataset.dataindex || `${dataindexPrefix}0`;
  const parsed = Number.parseInt(
    resolvedIndex.split('-').reverse()[0] || '0',
    10,
  );
  return Number.isNaN(parsed) ? 0 : parsed;
}

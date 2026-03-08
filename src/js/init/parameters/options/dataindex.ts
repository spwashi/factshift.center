import {getDataIndexForNumber, setDocumentDataIndex} from "../../../modes/dataindex/util";
import { getSpwashiParameters } from "../../../spwashi/parameters";

export function dataindex(searchParameters: URLSearchParams) {
  const parameters = getSpwashiParameters();
  if (searchParameters.has('dataindex')) {
    parameters.dataIndex = Number(searchParameters.get('dataindex') || parameters.dataIndex || 0);
    setDocumentDataIndex(getDataIndexForNumber(parameters.dataIndex));
  }
  return ['dataindex', parameters.dataIndex];
}

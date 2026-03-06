import {getDataIndexForNumber, setDocumentDataIndex} from "../../../modes/dataindex/util";
import { getSpwashiParameters } from "../../../spwashi/parameters";

export function dataindex(searchParameters) {
  const parameters = getSpwashiParameters();
  if (searchParameters.has('dataindex')) {
    parameters.dataIndex = +searchParameters.get('dataindex');
    setDocumentDataIndex(getDataIndexForNumber(parameters.dataIndex));
  }
  return ['dataindex', parameters.dataIndex];
}

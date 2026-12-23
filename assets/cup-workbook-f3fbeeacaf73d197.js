// One static Excel file supplies ALL records. No lookup value goes into the request.
(() => {
  'use strict';
  async function feedback({grade,award,recommendedClass,marks}) {
    const questions = await window.loadJinnuoLessons(grade);
    const items = questions.map(({number,module,difficulty,topic,solution,correct,review}, index) => {
      // Only the sixth-grade sheet has individual assessment columns for all subparts.
      const order = grade===6 ? index+1 : parseInt(number,10);
      const result = marks[order-1];
      if (![0,1,null].includes(result)) throw Error('Unknown question');
      const item = {number,module,difficulty,topic,solution};
      if (result===null) return {...item,mastery:null,category:null,text:null};
      return result===1
        ? {...item,mastery:'掌握',category:'已掌握的表现',text:correct}
        : {...item,mastery:'未完全掌握',category:'可能存在的问题',text:review};
    });
    return {shared:grade!==6,award,recommendedClass,items};
  }
  window.lookupJinnuoGradebook = async phone => {
    const result = await fetch('./assets/jinnuo-results.xlsx',{
      credentials:'omit',referrerPolicy:'no-referrer',cache:'no-cache',redirect:'error'
    });
    if (!result.ok) throw Error('Workbook unavailable');
    const records = await window.readJinnuoGradebook(await result.arrayBuffer());
    const matches = records.get(phone);
    if (!matches) return null;
    const reports = await Promise.all(matches.map(feedback));
    return reports.length===1 ? {report:reports[0]} : {reports};
  };
})();

/* Browser + Node self-built agent tier classifier (pure JS, no network or storage calls). */
(function (g) {
  'use strict';
  var AE = (g.AE = g.AE || {});

  var TIER_META = {
    T0: {
      code: 'T0',
      name: 'T0 Personal',
      summary: 'Read-only, your own data, no shared outputs.',
      controls: [
        'Keep the agent read-only on your own data.',
        'Do not share outputs as official team or company decisions.',
        'Run inside company-approved tools, never personal accounts.',
        'Keep a plain log of runs so you can spot mistakes early.',
      ],
    },
    T1: {
      code: 'T1',
      name: 'T1 Team',
      summary: 'Registered, named owner, read and draft only, no writes to a system of record.',
      controls: [
        'Register the agent in the team registry with one named owner.',
        'Allow read and draft actions only; block all writes to systems of record.',
        'Require a person to review every draft before it is sent or posted.',
        'Record a backup owner so the agent pauses cleanly if the owner changes role.',
      ],
    },
    T2: {
      code: 'T2',
      name: 'T2 Business process',
      summary: 'Full enterprise harness and the full agent lifecycle.',
      controls: [
        'Move the agent into the enterprise harness and central agent registry.',
        'Assign a named business owner with formal sign-off on limits and promotions.',
        'Pass golden-set evaluations and adversarial checks before any release.',
        'Enforce delegated identity, hard action limits, decision traces, and a tested kill switch.',
        'Run scheduled re-validation and automatic pause if the owner leaves or changes role.',
      ],
    },
  };

  function toPosInt(val, fallback) {
    var n = Math.floor(Number(val));
    return Number.isFinite(n) && n >= 1 ? n : fallback;
  }

  function classify(raw) {
    var input = raw || {};
    var reads = input.reads === 'team' || input.reads === 'enterprise' ? input.reads : 'own';
    var writes = input.writes === 'draft' || input.writes === 'system_of_record' ? input.writes : 'none';
    var audience = input.audience === 'one_team' || input.audience === 'multi_team' ? input.audience : 'builder';
    var dataClass = input.dataClass === 'restricted' ? 'restricted' : 'public_internal';
    var teamsCount = toPosInt(input.teamsCount, 1);
    var ownerInRole = input.ownerInRole !== false;

    var t2Reasons = [];
    if (writes === 'system_of_record') {
      t2Reasons.push({
        id: 'T2-WRITE',
        label: 'System-of-record write trigger',
        reason: 'Writes to a system of record must move to T2 Business process.',
      });
    }
    if (teamsCount > 1 || audience === 'multi_team') {
      t2Reasons.push({
        id: 'T2-MULTI-TEAM',
        label: 'Multi-team scope trigger',
        reason: 'An agent serving more than one team or external recipients must move to T2 Business process.',
      });
    }
    if (dataClass === 'restricted') {
      t2Reasons.push({
        id: 'T2-RESTRICTED-DATA',
        label: 'Restricted data trigger',
        reason: 'An agent touching a restricted data class (PII, regulated, financial ledger, or health data) must move to T2 Business process.',
      });
    }

    var tierCode;
    var rulesTriggered = [];
    var primaryRule;

    if (t2Reasons.length > 0) {
      tierCode = 'T2';
      rulesTriggered = t2Reasons.slice();
      primaryRule = t2Reasons[0];
    } else if (writes === 'draft' || reads === 'team' || reads === 'enterprise' || audience === 'one_team') {
      tierCode = 'T1';
      var t1Parts = [];
      if (writes === 'draft') t1Parts.push('creates drafts');
      if (reads === 'team') t1Parts.push('reads team-shared data');
      if (reads === 'enterprise') t1Parts.push('reads enterprise system data');
      if (audience === 'one_team') t1Parts.push('shares outputs with one team');
      primaryRule = {
        id: 'T1-TEAM-SCOPE',
        label: 'Team lane rule',
        reason: 'No T2 trigger fired, and the agent ' + t1Parts.join(', ') + ', so it belongs in T1 Team.',
      };
      rulesTriggered.push(primaryRule);
    } else {
      tierCode = 'T0';
      primaryRule = {
        id: 'T0-PERSONAL-SCOPE',
        label: 'Personal lane rule',
        reason: 'Read-only on the builder\'s own non-restricted data with no shared outputs stays in T0 Personal.',
      };
      rulesTriggered.push(primaryRule);
    }

    var meta = TIER_META[tierCode];
    var controls = meta.controls.slice();
    var paused = !ownerInRole;
    var exitAction = null;

    if (paused) {
      var exitRule = {
        id: 'EXIT-OWNER-CHANGE',
        label: 'Owner exit rule',
        reason: 'The named owner left or changed role: pause the agent unless a new owner adopts it within your company\'s set adoption window.',
      };
      rulesTriggered.push(exitRule);
      exitAction = exitRule.reason;
      controls.unshift('PAUSE NOW: disable runs until a new named owner adopts this agent within your company\'s adoption window.');
    }

    return {
      input: {
        reads: reads,
        writes: writes,
        audience: audience,
        dataClass: dataClass,
        teamsCount: teamsCount,
        ownerInRole: ownerInRole,
      },
      tier: meta.code,
      tierName: meta.name,
      summary: meta.summary,
      paused: paused,
      exitAction: exitAction,
      primaryRule: primaryRule,
      rulesTriggered: rulesTriggered,
      controls: controls,
    };
  }

  AE.tier = {
    TIER_META: TIER_META,
    classify: classify,
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);

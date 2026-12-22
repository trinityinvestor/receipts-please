Feature: app

  The app in app/ judges one deploy receipt line. The line carries what a
  shell observed beside what the receipt and the chain state; the model
  compares them, gives each of five checks an outcome, and answers one verdict.

  @RCP-01 @build
  Scenario: Pass needs every check
    Given the model in app/src/App.lex.tex
    When prism-code check has Lean's kernel prove App.pass_needs_every_check, App.every_pass_passes, App.verdict_is_one_of_three and App.verdict_ignores_order
    Then a verdict of pass means all five outcomes are pass
    And prism-code build replays a line with one pinned image and matching hashes, answered pass

  @RCP-02 @build
  Scenario: Any fail fails
    Given the model in app/src/App.lex.tex
    When prism-code check has Lean's kernel prove App.any_fail_fails
    Then one failing check gives the verdict fail
    And prism-code build replays a line whose lease query was refused and whose manifest hash differs, answered fail 2

  @RCP-03 @build
  Scenario: A bare tag never passes
    Given the model in app/src/App.lex.tex
    When prism-code check has Lean's kernel prove App.bare_class_fails_check_four
    Then a reference the model reads as a bare tag fails check four
    And prism-code build replays a line whose image is written nginx:1.25, answered fail 4

  @RCP-04 @build
  Scenario: Images combine by the worst outcome
    Given the model in app/src/App.lex.tex
    When prism-code check has Lean's kernel prove App.combine_passes_only_both
    Then two image outcomes are pass together only when each is pass
    And prism-code build replays a line with one pinned image and one bare tag, answered fail 4

  @RCP-05 @build
  Scenario: An update receipt cannot pass the lease check
    Given the model in app/src/App.lex.tex
    When prism-code check has Lean's kernel prove App.update_never_passes_lease_hash
    Then a receipt naming a previous receipt never gets pass on check three
    And prism-code build replays such a line, answered cannot check 3

  @RCP-06 @build
  Scenario: The answer names a check
    Given the model in app/src/App.lex.tex
    When prism-code check has Lean's kernel prove App.named_check_is_one_to_five and App.named_check_carries_the_verdict
    Then every answer that is not pass names a check from 1 to 5
    And prism-code build replays a line whose registry answered 503, answered cannot check 5

  @RCP-07 @build @rejects
  Scenario: Other lengths are refused
    Given the model in app/src/App.lex.tex
    When prism-code check has Lean's kernel prove App.refuses_other_lengths
    Then a line that is not 1337, 1868, 2399 or 2930 bytes is not accepted
    And prism-code build replays a line one byte short, answered invalid request

  @RCP-08 @build
  Scenario: The lease check follows the chain
    Given the model in app/src/App.lex.tex
    When prism-code check has Lean's kernel prove App.lease_check_follows_the_chain
    Then an absent lease fails, an unanswered query never passes, and a full match on a first receipt passes
    And prism-code build replays a line whose lease query answered 404, answered fail 3

  @RCP-09 @build
  Scenario: The image checks follow the registry
    Given the model in app/src/App.lex.tex
    When prism-code check has Lean's kernel prove App.image_checks_follow_the_registry and App.changed_name_never_passes
    Then an image the registry did not return is cannot check and a returned image whose bytes match passes
    And prism-code build replays a line whose registry bytes hash to another digest, answered fail 5

  @RCP-10 @build
  Scenario: The proposal's counts add up
    Given the proposal in app/src/Proposal.lex.tex
    When prism-code check has Lean's kernel prove its five theorems over the counts read from the chain
    Then the arithmetic on the counts is right, and the counts themselves stay measurements

  @RCP-11 @build
  Scenario: The proposal's two rules hold for every input
    Given the proposal in app/src/Proposal.lex.tex
    When prism-code check has Lean's kernel prove Proposal.a_bare_tag_never_passes and Proposal.an_absent_lease_never_passes
    Then no deployment with a bare tag or an absent lease gets pass

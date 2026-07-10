*** Settings ***
    Documentation        验证 gateway.dbc 中 ADASMsg.LaneKeep（车道保持）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN ADASMsg.LaneKeep 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 ADASMsg.LaneKeep（车道保持）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_038] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / ADASMsg (0x108)
    [Teardown]    Log    [TC_CAN_038] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.ADASMsg.LaneKeep
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.ADASMsg}    ${CAN.Gateway.ADASMsg.LaneKeep}    >= 0
    Log    CAN.Gateway.ADASMsg.LaneKeep 断言通过: >= 0

*** Keywords ***

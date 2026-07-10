*** Settings ***
    Documentation        验证 gateway.dbc 中 TPMSMsg.TirePressureFL（左前胎压）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN TPMSMsg.TirePressureFL 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 TPMSMsg.TirePressureFL（左前胎压）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_049] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / TPMSMsg (0x10B)
    [Teardown]    Log    [TC_CAN_049] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.TPMSMsg.TirePressureFL
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.TPMSMsg}    ${CAN.Gateway.TPMSMsg.TirePressureFL}    >= 0
    Log    CAN.Gateway.TPMSMsg.TirePressureFL 断言通过: >= 0

*** Keywords ***
